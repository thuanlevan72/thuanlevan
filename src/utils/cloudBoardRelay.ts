import { MqttBrowserClient, type MqttIncomingPublish } from './mqttBrowserClient.ts';
import {
  extractRoomCodeFromInput,
  getGameLabel,
  getSeatsForGame,
  hashRelayPublicId,
  normalizeRoomCode,
  type OnlineBoardGameType,
  type OnlineBoardSeat,
  type OnlineClientMessage,
  type OnlineRoomSnapshot,
  type OnlineRoomSummary,
  type OnlineServerMessage,
  type OnlineTimeControlId,
  sanitizePlayerName,
} from './onlineBoardProtocol.ts';
import {
  OnlineBoardRoomManager,
  type PersistedOnlineRoom,
  type RoomActionResult,
} from './onlineBoardRoomManager.ts';

export const RELAY_BROKER_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
] as const;

const RELAY_PREFIX = 'lumina-board/v1';
const ROOM_HEARTBEAT_TTL_MS = 120_000;
const HOST_HEARTBEAT_INTERVAL_MS = 12_000;
const QUICK_MATCH_WARMUP_MS = 750;
const JOIN_ROOM_TIMEOUT_MS = 7_500;
const CLOCK_SKEW_HARD_MAX_MS = 12 * 60 * 60_000;

export interface RelayLobbyRecord extends OnlineRoomSummary {
  hostPublicId: string;
  heartbeatAt: number;
}

export interface RelayRoomStateRecord {
  roomCode: string;
  hostPublicId: string;
  lobbyHostPublicId?: string;
  seatPublicIds: Record<string, string | null>;
  spectatorPublicIds: string[];
  snapshot: OnlineRoomSnapshot;
  lobbySummary: OnlineRoomSummary | null;
  heartbeatAt: number;
}

interface RelayRequestEnvelope {
  reqId: string;
  senderToken: string;
  playerName: string;
  message: OnlineClientMessage;
}

export function resolveRelayYourSeat(
  record: Pick<RelayRoomStateRecord, 'roomCode' | 'seatPublicIds' | 'spectatorPublicIds'>,
  playerToken: string
): OnlineBoardSeat | 'spectator' | null {
  const pubId = hashRelayPublicId(playerToken, record.roomCode);
  for (const [seat, id] of Object.entries(record.seatPublicIds)) {
    if (id && id === pubId) {
      return seat as OnlineBoardSeat;
    }
  }
  if (record.spectatorPublicIds.includes(pubId)) {
    return 'spectator';
  }
  return null;
}

export function materializeRelaySnapshot(
  record: RelayRoomStateRecord,
  playerToken: string,
  now = Date.now()
): OnlineRoomSnapshot {
  const yourSeat = resolveRelayYourSeat(record, playerToken);
  const baseSeries = record.snapshot.seriesScore ?? {
    firstSeatWins: 0,
    secondSeatWins: 0,
    draws: 0,
    yourWins: 0,
    opponentWins: 0,
  };
  const [firstSeat, secondSeat] = getSeatsForGame(record.snapshot.gameType);
  const yourWins =
    yourSeat === firstSeat
      ? baseSeries.firstSeatWins
      : yourSeat === secondSeat
      ? baseSeries.secondSeatWins
      : 0;
  const opponentWins =
    yourSeat === firstSeat
      ? baseSeries.secondSeatWins
      : yourSeat === secondSeat
      ? baseSeries.firstSeatWins
      : 0;
  return {
    ...record.snapshot,
    yourSeat,
    seriesScore: {
      ...baseSeries,
      yourWins,
      opponentWins,
    },
    serverNow: now,
  };
}

export function pickQuickMatchRelayRoom(
  rooms: readonly RelayLobbyRecord[],
  gameType: OnlineBoardGameType,
  timeControl: OnlineTimeControlId,
  selfToken: string,
  now = Date.now()
): RelayLobbyRecord | null {
  const selfLobbyId = hashRelayPublicId(selfToken, 'lobby');
  const fresh = rooms.filter(
    (r) =>
      r.gameType === gameType &&
      r.isPublic &&
      r.status === 'waiting' &&
      r.openSeat !== null &&
      r.hostPublicId !== selfLobbyId &&
      now - r.heartbeatAt <= ROOM_HEARTBEAT_TTL_MS
  );
  const exactTc = fresh.find((r) => r.timeControl === timeControl);
  return exactTc ?? fresh[0] ?? null;
}

export interface RelayStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface CloudBoardRelayOptions {
  playerToken: string;
  playerName: string;
  gameType: OnlineBoardGameType;
  onStatusChange: (status: 'connecting' | 'connected' | 'reconnecting' | 'error') => void;
  onServerMessage: (msg: OnlineServerMessage) => void;
  storage?: RelayStorageLike | null;
}

export class CloudBoardRelay {
  private client: MqttBrowserClient | null = null;
  private brokerIndex = 0;
  private disposed = false;
  private playerToken: string;
  private playerName: string;
  private gameType: OnlineBoardGameType;

  private lobbyMap = new Map<string, RelayLobbyRecord>();
  private lobbyReceivedAt = new Map<string, number>();
  private hostManager = new OnlineBoardRoomManager();
  private hostedRoomCode: string | null = null;
  private activeRoomCode: string | null = null;
  private suspendedRoomCode: string | null = null;
  private subscribedRoomTopics = new Set<string>();
  private connectedAtMs = 0;

  private pendingJoinCode: string | null = null;
  private pendingJoinSentForCode: string | null = null;
  private pendingJoinAsSpectator = false;
  private pendingJoinTimer: number | null = null;
  private pendingQuickMatchTc: OnlineTimeControlId | null = null;
  private pendingQuickMatchWarmupTc: OnlineTimeControlId | null = null;
  private quickMatchWarmupTimer: number | null = null;

  private heartbeatTimer: number | null = null;
  private clockTimeoutTimer: number | null = null;
  private lobbyPruneTimer: number | null = null;
  private options: CloudBoardRelayOptions;
  private reconnectTimer: number | null = null;
  private retryTimer: number | null = null;
  private secondRetryTimer: number | null = null;
  private storage: RelayStorageLike | null;

  constructor(options: CloudBoardRelayOptions) {
    this.options = options;
    this.playerToken = options.playerToken;
    this.playerName = sanitizePlayerName(options.playerName);
    this.gameType = options.gameType;
    this.storage =
      options.storage !== undefined
        ? options.storage
        : typeof window !== 'undefined' && window.localStorage
        ? window.localStorage
        : null;
  }

  private hostStorageKey(): string {
    return `lumina-board-host-v1-${this.gameType}-${this.playerToken}`;
  }

  private persistHostedRoom(roomCode: string): void {
    if (!this.storage) return;
    try {
      const state = this.hostManager.exportSingleRoomState(roomCode);
      if (!state || state.status !== 'playing') {
        this.storage.removeItem(this.hostStorageKey());
        return;
      }
      this.storage.setItem(this.hostStorageKey(), JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  private clearPersistedHostedRoom(): void {
    if (!this.storage) return;
    try {
      this.storage.removeItem(this.hostStorageKey());
    } catch {
      // Ignore storage access errors
    }
  }

  private restoreHostedRoomIfAny(): void {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(this.hostStorageKey());
      if (!raw) return;
      const parsed = JSON.parse(raw) as PersistedOnlineRoom;
      if (!parsed || parsed.gameType !== this.gameType || parsed.status !== 'playing') {
        this.storage.removeItem(this.hostStorageKey());
        return;
      }
      const imported = this.hostManager.importPersistedState([parsed], {
        markDisconnectedOnBoot: false,
      });
      if (imported > 0 && this.hostManager.getPlayerRoomCode(this.playerToken) === parsed.roomCode) {
        this.hostedRoomCode = parsed.roomCode;
        this.activeRoomCode = parsed.roomCode;
        this.hostManager.markConnected(this.playerToken, true);
        this.startHostLoops(parsed.roomCode);
        const snap = this.hostManager.getSnapshotForToken(parsed.roomCode, this.playerToken);
        if (snap) {
          this.options.onServerMessage({ type: 'room_state', snapshot: snap });
        }
      }
    } catch {
      this.clearPersistedHostedRoom();
    }
  }

  updatePlayerName(name: string): void {
    this.playerName = sanitizePlayerName(name);
  }

  start(): void {
    if (this.disposed) return;
    this.restoreHostedRoomIfAny();
    this.options.onStatusChange('connecting');
    this.connectNextBroker();

    if (this.lobbyPruneTimer === null) {
      this.lobbyPruneTimer = window.setInterval(() => {
        this.pruneStaleLobbyEntries();
      }, 10_000);
    }
  }

  private lobbyTopicFor(gameType: OnlineBoardGameType, roomCode: string): string {
    return `${RELAY_PREFIX}/lobby/${gameType}/${roomCode}`;
  }

  private roomStateTopic(roomCode: string): string {
    return `${RELAY_PREFIX}/room/${roomCode}/state`;
  }

  private roomReqTopic(roomCode: string): string {
    return `${RELAY_PREFIX}/room/${roomCode}/req`;
  }

  private roomErrTopic(roomCode: string, token: string): string {
    return `${RELAY_PREFIX}/room/${roomCode}/err/${token}`;
  }

  private connectNextBroker(): void {
    if (this.disposed) return;
    if (this.client) {
      this.client.close();
      this.client = null;
    }

    const brokerSequence = [0, 0, 1, 0, 1] as const;
    const targetBrokerIdx = brokerSequence[this.brokerIndex % brokerSequence.length];
    const brokerUrl = RELAY_BROKER_URLS[targetBrokerIdx];
    const clientId = `lbg-${this.playerToken.slice(0, 12)}-${Math.random().toString(36).slice(2, 6)}`;

    const client = new MqttBrowserClient(
      brokerUrl,
      {
        clientId,
        keepAliveSec: 25,
        cleanSession: true,
      },
      {
        onConnect: () => {
          if (this.disposed) {
            client.close();
            return;
          }
          this.connectedAtMs = Date.now();
          this.subscribedRoomTopics.clear();
          const baseTopics = [`${RELAY_PREFIX}/lobby/${this.gameType}/+`];
          if (this.hostedRoomCode) {
            baseTopics.push(this.roomReqTopic(this.hostedRoomCode));
            baseTopics.push(this.roomStateTopic(this.hostedRoomCode));
          }
          const subRoomCode = this.pendingJoinCode ?? this.activeRoomCode;
          if (subRoomCode && subRoomCode !== this.hostedRoomCode) {
            baseTopics.push(this.roomStateTopic(subRoomCode));
            baseTopics.push(this.roomErrTopic(subRoomCode, this.playerToken));
          }
          client.subscribe(baseTopics);
          for (const t of baseTopics) this.subscribedRoomTopics.add(t);

          if (this.hostedRoomCode) {
            this.publishHostedRoomState(this.hostedRoomCode);
          }

          if (
            this.pendingJoinCode &&
            this.pendingJoinCode !== this.hostedRoomCode &&
            this.pendingJoinSentForCode !== this.pendingJoinCode
          ) {
            const joinCode = this.pendingJoinCode;
            this.pendingJoinSentForCode = joinCode;
            this.publishRoomRequest(joinCode, {
              type: 'join_room',
              roomCode: joinCode,
              playerName: this.playerName,
              asSpectator: this.pendingJoinAsSpectator,
              expectedGameType: this.gameType,
            });
          }

          if (this.pendingQuickMatchWarmupTc !== null && this.quickMatchWarmupTimer === null) {
            const tc = this.pendingQuickMatchWarmupTc;
            this.quickMatchWarmupTimer = window.setTimeout(() => {
              this.quickMatchWarmupTimer = null;
              if (this.disposed || this.pendingQuickMatchWarmupTc !== tc) return;
              this.pendingQuickMatchWarmupTc = null;
              this.completeQuickMatchAfterWarmup(tc);
            }, QUICK_MATCH_WARMUP_MS);
          }

          this.options.onStatusChange('connected');
          this.options.onServerMessage({
            type: 'welcome',
            playerToken: this.playerToken,
            serverNow: Date.now(),
            activeRoomCode: this.activeRoomCode,
          });
          this.emitLobbyRooms();
        },
        onMessage: (msg) => {
          this.handleMqttMessage(msg);
        },
        onError: () => {
          // Wait for onClose to rotate/retry broker cleanly
        },
        onClose: () => {
          if (this.disposed) return;
          this.brokerIndex += 1;
          this.options.onStatusChange('reconnecting');
          if (this.reconnectTimer !== null) {
            window.clearTimeout(this.reconnectTimer);
          }
          const delay = this.brokerIndex % 5 === 0 ? 1800 : 350;
          this.reconnectTimer = window.setTimeout(() => {
            this.connectNextBroker();
          }, delay);
        },
      }
    );

    this.client = client;
    client.connect(7000);
  }

  private subscribeTopicsIfConnected(topics: string[]): void {
    if (!this.client?.isConnected()) return;
    const fresh = topics.filter((t) => !this.subscribedRoomTopics.has(t));
    if (fresh.length === 0) return;
    for (const t of fresh) this.subscribedRoomTopics.add(t);
    this.client.subscribe(fresh);
  }

  private isLobbyEntryFresh(entry: RelayLobbyRecord, now: number): boolean {
    if (Math.abs(now - entry.heartbeatAt) > CLOCK_SKEW_HARD_MAX_MS) {
      return false;
    }
    const receivedAt = this.lobbyReceivedAt.get(entry.roomCode);
    if (receivedAt !== undefined && now - receivedAt <= ROOM_HEARTBEAT_TTL_MS) {
      return true;
    }
    return now - entry.heartbeatAt <= ROOM_HEARTBEAT_TTL_MS && entry.heartbeatAt - now <= 120_000;
  }

  private emitLobbyRooms(): void {
    const now = Date.now();
    const list: OnlineRoomSummary[] = [];
    for (const entry of this.lobbyMap.values()) {
      if (entry.gameType !== this.gameType) continue;
      if (!this.isLobbyEntryFresh(entry, now)) continue;
      list.push({
        roomCode: entry.roomCode,
        gameType: entry.gameType,
        hostName: entry.hostName,
        status: entry.status,
        isPublic: entry.isPublic,
        timeControl: entry.timeControl,
        playerCount: entry.playerCount,
        spectatorCount: entry.spectatorCount,
        openSeat: entry.openSeat,
        createdAt: entry.createdAt,
      });
    }
    list.sort((a, b) => b.createdAt - a.createdAt);
    this.options.onServerMessage({ type: 'lobby_rooms', rooms: list });
  }

  private pruneStaleLobbyEntries(): void {
    const now = Date.now();
    let changed = false;
    for (const [code, entry] of this.lobbyMap.entries()) {
      if (!this.isLobbyEntryFresh(entry, now)) {
        this.lobbyMap.delete(code);
        this.lobbyReceivedAt.delete(code);
        changed = true;
      }
    }
    if (changed) {
      this.emitLobbyRooms();
    }
  }

  private clearQuickMatchWarmup(): void {
    this.pendingQuickMatchWarmupTc = null;
    if (this.quickMatchWarmupTimer !== null) {
      window.clearTimeout(this.quickMatchWarmupTimer);
      this.quickMatchWarmupTimer = null;
    }
  }

  private clearPendingJoinTimer(): void {
    if (this.pendingJoinTimer !== null) {
      window.clearTimeout(this.pendingJoinTimer);
      this.pendingJoinTimer = null;
    }
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.secondRetryTimer !== null) {
      window.clearTimeout(this.secondRetryTimer);
      this.secondRetryTimer = null;
    }
  }

  private stopHostLoops(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.clockTimeoutTimer !== null) {
      window.clearInterval(this.clockTimeoutTimer);
      this.clockTimeoutTimer = null;
    }
  }

  private startHostLoops(roomCode: string): void {
    this.stopHostLoops();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.disposed || this.hostedRoomCode !== roomCode) return;
      this.publishHostedRoomState(roomCode);
    }, HOST_HEARTBEAT_INTERVAL_MS);

    this.clockTimeoutTimer = window.setInterval(() => {
      if (this.disposed || this.hostedRoomCode !== roomCode) return;
      const timedOut = this.hostManager.tickTimeouts();
      if (timedOut.some((item) => item.roomCode === roomCode)) {
        this.publishHostedRoomState(roomCode);
        const snap = this.hostManager.getSnapshotForToken(roomCode, this.playerToken);
        if (snap) {
          this.options.onServerMessage({ type: 'room_state', snapshot: snap });
        }
      }
    }, 1000);
  }

  private publishHostedRoomState(roomCode: string): void {
    if (!this.client?.isConnected()) return;
    const exported = this.hostManager.exportRelayRoomState(roomCode);
    if (!exported) {
      this.client.publish(this.roomStateTopic(roomCode), '', true);
      this.client.publish(this.lobbyTopicFor(this.gameType, roomCode), '', true);
      return;
    }

    this.client.publish(this.roomStateTopic(roomCode), JSON.stringify(exported), true);
    if (exported.lobbySummary) {
      const lobbyPayload: RelayLobbyRecord = {
        ...exported.lobbySummary,
        hostPublicId: exported.lobbyHostPublicId,
        heartbeatAt: exported.heartbeatAt,
      };
      this.client.publish(
        this.lobbyTopicFor(exported.lobbySummary.gameType, roomCode),
        JSON.stringify(lobbyPayload),
        true
      );
    } else {
      this.client.publish(
        this.lobbyTopicFor(exported.snapshot.gameType, roomCode),
        '',
        true
      );
    }
  }

  private clearHostedRoomRetained(roomCode: string): void {
    if (this.client?.isConnected()) {
      this.client.publish(this.lobbyTopicFor(this.gameType, roomCode), '', true);
      this.client.publish(this.roomStateTopic(roomCode), '', true);
    }
  }

  private handleHostAction(
    roomCode: string,
    senderToken: string,
    senderName: string,
    msg: OnlineClientMessage
  ): void {
    let result: RoomActionResult;
    switch (msg.type) {
      case 'join_room':
        result = this.hostManager.joinRoom(senderToken, roomCode, senderName, {
          asSpectator: msg.asSpectator,
          expectedGameType: msg.expectedGameType,
        });
        break;
      case 'leave_room':
        result = this.hostManager.leaveRoom(senderToken, roomCode, {
          keepSeat: Boolean(msg.keepSeat),
        });
        break;
      case 'make_move':
        result = this.hostManager.submitMove(
          senderToken,
          roomCode,
          msg.from,
          msg.to,
          msg.promotion
        );
        break;
      case 'pass_turn':
        result = this.hostManager.passTurn(senderToken, roomCode);
        break;
      case 'resign':
        result = this.hostManager.resign(senderToken, roomCode);
        break;
      case 'offer_draw':
        result = this.hostManager.offerDraw(senderToken, roomCode);
        break;
      case 'respond_draw':
        result = this.hostManager.respondDraw(senderToken, roomCode, Boolean(msg.accept));
        break;
      case 'request_rematch':
        result = this.hostManager.requestRematch(senderToken, roomCode);
        break;
      case 'send_chat':
        result = this.hostManager.sendChat(senderToken, roomCode, msg.text);
        break;
      case 'claim_disconnect_win':
        result = this.hostManager.claimDisconnectOutcome(
          senderToken,
          roomCode,
          msg.outcome === 'draw' ? 'draw' : 'win'
        );
        break;
      default:
        return;
    }

    if (!result.ok) {
      if (senderToken === this.playerToken) {
        this.options.onServerMessage({
          type: 'error',
          code: result.code,
          message: result.message,
          ...(result.targetGameType ? { targetGameType: result.targetGameType } : {}),
        });
      } else if (this.client?.isConnected()) {
        this.client.publish(
          this.roomErrTopic(roomCode, senderToken),
          JSON.stringify({
            code: result.code,
            message: result.message,
            ...(result.targetGameType ? { targetGameType: result.targetGameType } : {}),
          }),
          false
        );
      }
      return;
    }

    this.persistHostedRoom(roomCode);
    this.publishHostedRoomState(roomCode);
    const localSnap = this.hostManager.getSnapshotForToken(roomCode, this.playerToken);
    if (localSnap) {
      this.options.onServerMessage({ type: 'room_state', snapshot: localSnap });
    }
  }

  private completeQuickMatchAfterWarmup(tc: OnlineTimeControlId): void {
    const now = Date.now();
    const freshEntries = Array.from(this.lobbyMap.values()).filter((entry) =>
      this.isLobbyEntryFresh(entry, now)
    );
    const selfLobbyId = hashRelayPublicId(this.playerToken, 'lobby');
    const candidate = pickQuickMatchRelayRoom(
      freshEntries,
      this.gameType,
      tc,
      this.playerToken,
      // Pass normalized reference now if skew-safe entries already passed freshness
      now
    ) ??
      freshEntries.find(
        (r) =>
          r.gameType === this.gameType &&
          r.isPublic &&
          r.status === 'waiting' &&
          r.openSeat !== null &&
          r.hostPublicId !== selfLobbyId
      ) ??
      null;

    if (candidate) {
      this.pendingQuickMatchTc = tc;
      this.send({
        type: 'join_room',
        roomCode: candidate.roomCode,
        playerName: this.playerName,
        expectedGameType: this.gameType,
      });
    } else {
      this.pendingQuickMatchTc = null;
      this.send({
        type: 'create_room',
        gameType: this.gameType,
        playerName: this.playerName,
        seatPref: 'random',
        isPublic: true,
        timeControl: tc,
      });
    }
  }

  private handleMqttMessage(pkt: MqttIncomingPublish): void {
    const lobbyPrefix = `${RELAY_PREFIX}/lobby/${this.gameType}/`;
    if (pkt.topic.startsWith(lobbyPrefix)) {
      const code = normalizeRoomCode(pkt.topic.slice(lobbyPrefix.length));
      if (!code) return;
      if (!pkt.payload.trim()) {
        const deleted = this.lobbyMap.delete(code);
        this.lobbyReceivedAt.delete(code);
        if (deleted) {
          this.emitLobbyRooms();
        }
        return;
      }
      try {
        const parsed = JSON.parse(pkt.payload) as RelayLobbyRecord;
        if (!parsed || !parsed.roomCode) return;
        const now = Date.now();
        if (Math.abs(now - parsed.heartbeatAt) > CLOCK_SKEW_HARD_MAX_MS) {
          return;
        }
        this.lobbyMap.set(code, parsed);
        this.lobbyReceivedAt.set(code, now);
        this.emitLobbyRooms();

        if (this.pendingQuickMatchWarmupTc !== null) {
          const tc = this.pendingQuickMatchWarmupTc;
          const selfLobbyId = hashRelayPublicId(this.playerToken, 'lobby');
          const freshMatch =
            parsed.gameType === this.gameType &&
            parsed.isPublic &&
            parsed.status === 'waiting' &&
            parsed.openSeat !== null &&
            parsed.hostPublicId !== selfLobbyId;
          if (freshMatch) {
            this.clearQuickMatchWarmup();
            this.completeQuickMatchAfterWarmup(tc);
          }
        }
      } catch {
        // Ignore malformed lobby entry
      }
      return;
    }

    const roomPrefix = `${RELAY_PREFIX}/room/`;
    if (!pkt.topic.startsWith(roomPrefix)) return;
    const rest = pkt.topic.slice(roomPrefix.length);
    const slashIdx = rest.indexOf('/');
    if (slashIdx <= 0) return;
    const code = normalizeRoomCode(rest.slice(0, slashIdx));
    const sub = rest.slice(slashIdx + 1);

    if (sub === 'req' && this.hostedRoomCode === code) {
      try {
        const req = JSON.parse(pkt.payload) as RelayRequestEnvelope;
        if (!req || !req.senderToken || !req.message) return;
        if (req.senderToken === this.playerToken) return; // Handled directly by host
        this.handleHostAction(code, req.senderToken, req.playerName, req.message);
      } catch {
        // Ignore malformed guest request
      }
      return;
    }

    if (sub === `err/${this.playerToken}`) {
      try {
        const errPayload = JSON.parse(pkt.payload) as {
          code?: string;
          message?: string;
          targetGameType?: OnlineBoardGameType;
        };
        if (
          errPayload.code === 'ROOM_FULL' &&
          this.pendingQuickMatchTc !== null &&
          this.pendingJoinCode === code
        ) {
          const tc = this.pendingQuickMatchTc;
          this.pendingQuickMatchTc = null;
          this.pendingJoinCode = null;
          this.pendingJoinSentForCode = null;
          this.clearPendingJoinTimer();
          this.send({
            type: 'create_room',
            gameType: this.gameType,
            playerName: this.playerName,
            seatPref: 'random',
            isPublic: true,
            timeControl: tc,
          });
          return;
        }
        if (typeof errPayload.message === 'string') {
          this.clearPendingJoinTimer();
          this.pendingJoinCode = null;
          this.pendingJoinSentForCode = null;
          this.options.onServerMessage({
            type: 'error',
            code: errPayload.code ?? 'ERROR',
            message: errPayload.message,
            ...(errPayload.targetGameType ? { targetGameType: errPayload.targetGameType } : {}),
          });
        }
      } catch {
        // Ignore malformed err payload
      }
      return;
    }

    if (sub === 'state') {
      if (this.hostedRoomCode === code) return; // Host uses authoritative local state
      if (!pkt.payload.trim()) {
        if (this.activeRoomCode === code) {
          this.activeRoomCode = null;
          this.options.onServerMessage({ type: 'room_left', roomCode: code });
        }
        return;
      }

      try {
        const record = JSON.parse(pkt.payload) as RelayRoomStateRecord;
        if (!record || record.roomCode !== code) return;
        const isExplicitTarget =
          this.pendingJoinCode === code || this.activeRoomCode === code;
        if (!isExplicitTarget && Date.now() - record.heartbeatAt > ROOM_HEARTBEAT_TTL_MS * 2) {
          return;
        }
        if (record.snapshot.gameType !== this.gameType) {
          if (this.pendingJoinCode === code) {
            this.clearPendingJoinTimer();
            this.pendingJoinCode = null;
            this.pendingJoinSentForCode = null;
            const targetLabel = getGameLabel(record.snapshot.gameType);
            this.options.onServerMessage({
              type: 'error',
              code: 'GAME_MISMATCH',
              message: `Phòng #${code} là phòng ${targetLabel}. Bạn có thể chuyển sang bàn ${targetLabel} để vào ngay.`,
              targetGameType: record.snapshot.gameType,
            });
          }
          return;
        }

        const yourSeat = resolveRelayYourSeat(record, this.playerToken);
        const existingSeatObj =
          yourSeat && yourSeat !== 'spectator' ? record.snapshot.players[yourSeat] : null;
        const needsSeatRefresh =
          this.pendingJoinCode === code &&
          (!yourSeat ||
            (existingSeatObj !== null && (!existingSeatObj.connected || existingSeatObj.left)));

        if (needsSeatRefresh && this.pendingJoinSentForCode !== code) {
          this.pendingJoinSentForCode = code;
          this.publishRoomRequest(code, {
            type: 'join_room',
            roomCode: code,
            playerName: this.playerName,
            asSpectator: this.pendingJoinAsSpectator,
            expectedGameType: this.gameType,
          });
        }

        if (yourSeat || this.activeRoomCode === code) {
          if (this.suspendedRoomCode === code && this.pendingJoinCode !== code) {
            return;
          }
          if (
            yourSeat &&
            (yourSeat === 'spectator' ||
              (existingSeatObj !== null && existingSeatObj.connected && !existingSeatObj.left))
          ) {
            this.clearPendingJoinTimer();
            if (this.pendingJoinCode === code) {
              this.pendingJoinCode = null;
              this.pendingJoinSentForCode = null;
              this.pendingQuickMatchTc = null;
            }
          }
          this.activeRoomCode = code;
          const snapshot = materializeRelaySnapshot(record, this.playerToken);
          this.options.onServerMessage({ type: 'room_state', snapshot });
        }
      } catch {
        // Ignore malformed room snapshot
      }
    }
  }

  private publishRoomRequest(roomCode: string, message: OnlineClientMessage): void {
    if (!this.client?.isConnected()) return;
    const envelope: RelayRequestEnvelope = {
      reqId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      senderToken: this.playerToken,
      playerName: this.playerName,
      message,
    };
    this.client.publish(this.roomReqTopic(roomCode), JSON.stringify(envelope), false);
  }

  send(msg: OnlineClientMessage): void {
    if (this.disposed) return;

    if (msg.type === 'hello') {
      this.updatePlayerName(msg.playerName);
      return;
    }

    if (msg.type === 'subscribe_lobby') {
      this.emitLobbyRooms();
      return;
    }

    if (msg.type === 'quick_match') {
      const tc = msg.timeControl ?? 'untimed';
      this.clearQuickMatchWarmup();
      const now = Date.now();
      const freshEntries = Array.from(this.lobbyMap.values()).filter((entry) =>
        this.isLobbyEntryFresh(entry, now)
      );
      const selfLobbyId = hashRelayPublicId(this.playerToken, 'lobby');
      const immediateCandidate =
        freshEntries.find(
          (r) =>
            r.gameType === msg.gameType &&
            r.isPublic &&
            r.status === 'waiting' &&
            r.openSeat !== null &&
            r.hostPublicId !== selfLobbyId &&
            r.timeControl === tc
        ) ??
        freshEntries.find(
          (r) =>
            r.gameType === msg.gameType &&
            r.isPublic &&
            r.status === 'waiting' &&
            r.openSeat !== null &&
            r.hostPublicId !== selfLobbyId
        ) ??
        null;

      if (immediateCandidate) {
        this.pendingQuickMatchTc = tc;
        this.send({
          type: 'join_room',
          roomCode: immediateCandidate.roomCode,
          playerName: msg.playerName,
          expectedGameType: msg.gameType,
        });
        return;
      }

      const recentlyConnected =
        !this.client?.isConnected() || now - this.connectedAtMs < QUICK_MATCH_WARMUP_MS;
      if (recentlyConnected) {
        this.pendingQuickMatchWarmupTc = tc;
        if (this.client?.isConnected()) {
          this.quickMatchWarmupTimer = window.setTimeout(() => {
            this.quickMatchWarmupTimer = null;
            if (this.disposed || this.pendingQuickMatchWarmupTc !== tc) return;
            this.pendingQuickMatchWarmupTc = null;
            this.completeQuickMatchAfterWarmup(tc);
          }, QUICK_MATCH_WARMUP_MS);
        }
        return;
      }

      this.completeQuickMatchAfterWarmup(tc);
      return;
    }

    if (msg.type === 'create_room') {
      this.suspendedRoomCode = null;
      this.clearQuickMatchWarmup();
      if (this.hostedRoomCode) {
        this.clearHostedRoomRetained(this.hostedRoomCode);
        this.hostManager.leaveRoom(this.playerToken, this.hostedRoomCode);
      }
      this.clearPendingJoinTimer();
      this.pendingJoinCode = null;
      this.pendingJoinSentForCode = null;

      const res = this.hostManager.createRoom(this.playerToken, msg.playerName, {
        gameType: msg.gameType,
        seatPref: msg.seatPref,
        isPublic: msg.isPublic,
        timeControl: msg.timeControl,
        boardSize: msg.boardSize,
      });
      if (!res.ok) {
        this.options.onServerMessage({
          type: 'error',
          code: res.code,
          message: res.message,
        });
        return;
      }

      this.hostedRoomCode = res.roomCode;
      this.activeRoomCode = res.roomCode;
      this.subscribeTopicsIfConnected([
        this.roomReqTopic(res.roomCode),
        this.roomStateTopic(res.roomCode),
      ]);
      this.publishHostedRoomState(res.roomCode);
      this.startHostLoops(res.roomCode);

      const snap = this.hostManager.getSnapshotForToken(res.roomCode, this.playerToken);
      if (snap) {
        this.options.onServerMessage({ type: 'room_state', snapshot: snap });
      }
      return;
    }

    if (msg.type === 'join_room') {
      this.clearQuickMatchWarmup();
      const cleanCode = extractRoomCodeFromInput(msg.roomCode);
      if (this.suspendedRoomCode === cleanCode) {
        this.suspendedRoomCode = null;
      }
      if (!cleanCode) {
        this.options.onServerMessage({
          type: 'error',
          code: 'INVALID_ROOM',
          message: 'Mã phòng không hợp lệ.',
        });
        return;
      }

      if (
        this.hostedRoomCode === cleanCode ||
        this.hostManager.getPlayerRoomCode(this.playerToken) === cleanCode
      ) {
        this.hostedRoomCode = cleanCode;
        this.activeRoomCode = cleanCode;
        this.subscribeTopicsIfConnected([
          this.roomReqTopic(cleanCode),
          this.roomStateTopic(cleanCode),
        ]);
        this.startHostLoops(cleanCode);
        this.handleHostAction(cleanCode, this.playerToken, msg.playerName, {
          ...msg,
          roomCode: cleanCode,
        });
        return;
      }

      this.clearPendingJoinTimer();
      this.pendingJoinCode = cleanCode;
      this.pendingJoinSentForCode = null;
      this.pendingJoinAsSpectator = Boolean(msg.asSpectator);

      this.subscribeTopicsIfConnected([
        this.roomStateTopic(cleanCode),
        this.roomErrTopic(cleanCode, this.playerToken),
      ]);

      if (this.client?.isConnected()) {
        this.pendingJoinSentForCode = cleanCode;
        this.publishRoomRequest(cleanCode, {
          type: 'join_room',
          roomCode: cleanCode,
          playerName: this.playerName,
          asSpectator: this.pendingJoinAsSpectator,
          expectedGameType: this.gameType,
        });
      }

      const sendRetryJoin = () => {
        if (
          this.pendingJoinCode === cleanCode &&
          this.activeRoomCode !== cleanCode &&
          this.client?.isConnected()
        ) {
          this.pendingJoinSentForCode = cleanCode;
          this.publishRoomRequest(cleanCode, {
            type: 'join_room',
            roomCode: cleanCode,
            playerName: this.playerName,
            asSpectator: this.pendingJoinAsSpectator,
            expectedGameType: this.gameType,
          });
        }
      };

      this.retryTimer = window.setTimeout(sendRetryJoin, 1400);
      this.secondRetryTimer = window.setTimeout(sendRetryJoin, 3200);

      this.pendingJoinTimer = window.setTimeout(() => {
        if (this.pendingJoinCode === cleanCode && this.activeRoomCode !== cleanCode) {
          this.pendingJoinCode = null;
          this.pendingJoinSentForCode = null;
          this.clearPendingJoinTimer();
          if (this.pendingQuickMatchTc !== null) {
            const tc = this.pendingQuickMatchTc;
            this.pendingQuickMatchTc = null;
            this.lobbyMap.delete(cleanCode);
            this.lobbyReceivedAt.delete(cleanCode);
            this.emitLobbyRooms();
            this.send({
              type: 'create_room',
              gameType: this.gameType,
              playerName: this.playerName,
              seatPref: 'random',
              isPublic: true,
              timeControl: tc,
            });
            return;
          }
          this.options.onServerMessage({
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: `Không tìm thấy phòng #${cleanCode} hoặc chủ phòng đã thoát.`,
          });
        }
      }, JOIN_ROOM_TIMEOUT_MS);
      return;
    }

    if (msg.type === 'leave_room') {
      this.clearQuickMatchWarmup();
      const code = normalizeRoomCode(msg.roomCode ?? this.activeRoomCode ?? '');
      this.clearPendingJoinTimer();
      this.pendingJoinCode = null;
      this.pendingJoinSentForCode = null;
      this.pendingQuickMatchTc = null;

      if (this.hostedRoomCode && (!code || code === this.hostedRoomCode)) {
        const hostCode = this.hostedRoomCode;
        const keepSeat = Boolean(msg.keepSeat);
        if (keepSeat) {
          this.suspendedRoomCode = hostCode;
          this.hostManager.leaveRoom(this.playerToken, hostCode, { keepSeat: true });
          this.persistHostedRoom(hostCode);
          this.publishHostedRoomState(hostCode);
          this.stopHostLoops();
          this.hostedRoomCode = null;
          this.activeRoomCode = null;
          this.options.onServerMessage({ type: 'room_left', roomCode: hostCode });
          return;
        }
        this.suspendedRoomCode = null;
        this.stopHostLoops();
        this.hostManager.leaveRoom(this.playerToken, hostCode);
        this.clearHostedRoomRetained(hostCode);
        this.clearPersistedHostedRoom();
        this.hostedRoomCode = null;
        this.activeRoomCode = null;
        this.options.onServerMessage({ type: 'room_left', roomCode: hostCode });
        return;
      }

      if (code) {
        this.suspendedRoomCode = msg.keepSeat ? code : null;
        this.publishRoomRequest(code, msg);
        if (this.activeRoomCode === code) {
          this.activeRoomCode = null;
        }
        this.options.onServerMessage({ type: 'room_left', roomCode: code });
      }
      return;
    }

    const targetCode = normalizeRoomCode(
      'roomCode' in msg && msg.roomCode ? msg.roomCode : this.activeRoomCode ?? ''
    );
    if (!targetCode) return;

    if (this.hostedRoomCode === targetCode) {
      this.handleHostAction(targetCode, this.playerToken, this.playerName, msg);
      return;
    }

    this.publishRoomRequest(targetCode, msg);
  }

  destroy(): void {
    if (this.disposed) return;
    if (this.hostedRoomCode) {
      const hostSnap = this.hostManager.getSnapshotForToken(this.hostedRoomCode, this.playerToken);
      if (hostSnap?.status === 'playing') {
        this.hostManager.markConnected(this.playerToken, false);
        this.persistHostedRoom(this.hostedRoomCode);
        this.publishHostedRoomState(this.hostedRoomCode);
      } else {
        this.clearHostedRoomRetained(this.hostedRoomCode);
        this.clearPersistedHostedRoom();
      }
      this.hostedRoomCode = null;
    }
    this.disposed = true;
    this.clearQuickMatchWarmup();
    this.clearPendingJoinTimer();
    this.stopHostLoops();
    if (this.lobbyPruneTimer !== null) {
      window.clearInterval(this.lobbyPruneTimer);
      this.lobbyPruneTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.client) {
      this.client.close();
      this.client = null;
    }
  }
}
