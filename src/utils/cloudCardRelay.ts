import { MqttBrowserClient, type MqttIncomingPublish } from './mqttBrowserClient.ts';
import {
  extractRoomCodeFromInput,
  hashRelayPublicId,
  normalizeRoomCode,
  sanitizePlayerName,
} from './onlineBoardProtocol.ts';
import {
  type OnlineCardClientMessage,
  type OnlineCardGameType,
  type OnlineCardRoomSnapshot,
  type OnlineCardRoomSummary,
  type OnlineCardServerMessage,
} from './onlineCardProtocol.ts';
import {
  type CardRoomActionResult,
  OnlineCardRoomManager,
} from './onlineCardRoomManager.ts';
import type { PlayingCard } from './tienLenEngine.ts';

const RELAY_BROKER_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
] as const;

const RELAY_PREFIX = 'lumina-card/v1';
const ROOM_HEARTBEAT_TTL_MS = 120_000;
const HOST_HEARTBEAT_INTERVAL_MS = 12_000;

interface RelayCardLobbyRecord extends OnlineCardRoomSummary {
  hostPublicId: string;
  heartbeatAt: number;
}

interface RelayCardStateRecord {
  roomCode: string;
  hostPublicId: string;
  seatPublicIds: Record<number, string | null>;
  snapshot: OnlineCardRoomSnapshot; // strictly sanitized: yourHand = []
  heartbeatAt: number;
}

interface RelayCardPrivateHandRecord {
  roomCode: string;
  seatIndex: number;
  hand: PlayingCard[];
  eatableDiscardCard: PlayingCard | null;
  lockedEatCardIds: string[];
  heartbeatAt: number;
}

interface RelayCardRequestEnvelope {
  senderToken: string;
  playerName: string;
  message: OnlineCardClientMessage;
}

export interface CloudCardRelayOptions {
  playerToken: string;
  playerName: string;
  gameType: OnlineCardGameType;
  onStatusChange: (status: 'connecting' | 'connected' | 'reconnecting' | 'error') => void;
  onServerMessage: (msg: OnlineCardServerMessage) => void;
}

/**
 * Fallback peer-hosted MQTT relay for static deployments (e.g., Vercel without WS backend).
 * Public room state NEVER includes private hands; each human's hand is published ONLY on their
 * salted per-player hand topic.
 */
export class CloudCardRelay {
  private client: MqttBrowserClient | null = null;
  private brokerIndex = 0;
  private disposed = false;
  private playerToken: string;
  private playerName: string;
  private gameType: OnlineCardGameType;
  private options: CloudCardRelayOptions;

  private lobbyMap = new Map<string, RelayCardLobbyRecord>();
  private hostManager = new OnlineCardRoomManager();
  private hostedRoomCode: string | null = null;
  private activeRoomCode: string | null = null;
  private seatTokensByIndex = new Map<number, string>();
  private latestPublicState: RelayCardStateRecord | null = null;
  private latestPrivateHand: RelayCardPrivateHandRecord | null = null;
  private heartbeatTimer: number | null = null;
  private botTimer: number | null = null;
  private lobbyPruneTimer: number | null = null;

  constructor(options: CloudCardRelayOptions) {
    this.options = options;
    this.playerToken = options.playerToken;
    this.playerName = sanitizePlayerName(options.playerName, 'Bài Thủ');
    this.gameType = options.gameType;
  }

  updatePlayerName(name: string): void {
    this.playerName = sanitizePlayerName(name, 'Bài Thủ');
  }

  start(): void {
    if (this.disposed) return;
    this.options.onStatusChange('connecting');
    this.connectNextBroker();
    if (this.lobbyPruneTimer === null) {
      this.lobbyPruneTimer = window.setInterval(() => {
        const now = Date.now();
        let changed = false;
        for (const [code, entry] of this.lobbyMap.entries()) {
          if (now - entry.heartbeatAt > ROOM_HEARTBEAT_TTL_MS) {
            this.lobbyMap.delete(code);
            changed = true;
          }
        }
        if (changed) this.emitLobby();
      }, 10_000);
    }
  }

  private lobbyTopic(gameType: OnlineCardGameType, roomCode: string): string {
    return `${RELAY_PREFIX}/lobby/${gameType}/${roomCode}`;
  }

  private stateTopic(roomCode: string): string {
    return `${RELAY_PREFIX}/room/${roomCode}/state`;
  }

  private handTopic(roomCode: string, pubId: string): string {
    return `${RELAY_PREFIX}/room/${roomCode}/hand/${pubId}`;
  }

  private reqTopic(roomCode: string): string {
    return `${RELAY_PREFIX}/room/${roomCode}/req`;
  }

  private errTopic(roomCode: string, pubId: string): string {
    return `${RELAY_PREFIX}/room/${roomCode}/err/${pubId}`;
  }

  private myPubId(roomCode: string): string {
    return hashRelayPublicId(this.playerToken, roomCode);
  }

  private connectNextBroker(): void {
    if (this.disposed) return;
    if (this.client) {
      this.client.close();
      this.client = null;
    }
    const url = RELAY_BROKER_URLS[this.brokerIndex % RELAY_BROKER_URLS.length];
    const client = new MqttBrowserClient(
      url,
      {
        clientId: `lcg-${this.playerToken.slice(0, 10)}-${Math.random().toString(36).slice(2, 6)}`,
        keepAliveSec: 25,
        cleanSession: true,
      },
      {
        onConnect: () => {
          if (this.disposed) return;
          const topics = [`${RELAY_PREFIX}/lobby/${this.gameType}/+`];
          if (this.hostedRoomCode) {
            topics.push(this.reqTopic(this.hostedRoomCode));
          }
          if (this.activeRoomCode && this.activeRoomCode !== this.hostedRoomCode) {
            const pub = this.myPubId(this.activeRoomCode);
            topics.push(this.stateTopic(this.activeRoomCode));
            topics.push(this.handTopic(this.activeRoomCode, pub));
            topics.push(this.errTopic(this.activeRoomCode, pub));
          }
          client.subscribe(topics);
          this.options.onStatusChange('connected');
          this.options.onServerMessage({
            type: 'welcome',
            playerToken: this.playerToken,
            serverNow: Date.now(),
            activeRoomCode: this.activeRoomCode,
          });
          this.emitLobby();
        },
        onMessage: (pkt) => this.handlePacket(pkt),
        onClose: () => {
          if (this.disposed) return;
          this.brokerIndex += 1;
          this.options.onStatusChange('reconnecting');
          window.setTimeout(() => this.connectNextBroker(), 1500);
        },
        onError: () => {
          if (!this.disposed) this.options.onStatusChange('reconnecting');
        },
      }
    );
    this.client = client;
    client.connect();
  }

  private emitLobby(): void {
    const rooms = Array.from(this.lobbyMap.values()).filter(
      (r) => r.gameType === this.gameType && r.isPublic && r.status !== 'finished'
    );
    this.options.onServerMessage({ type: 'lobby_rooms', rooms });
  }

  private emitGuestSnapshot(): void {
    const rec = this.latestPublicState;
    if (!rec) return;
    const pub = this.myPubId(rec.roomCode);
    let yourSeat: number | 'spectator' | null = null;
    for (const [idxStr, id] of Object.entries(rec.seatPublicIds)) {
      if (id && id === pub) {
        yourSeat = Number(idxStr);
        break;
      }
    }
    const priv =
      this.latestPrivateHand && this.latestPrivateHand.roomCode === rec.roomCode
        ? this.latestPrivateHand
        : null;
    const snapshot: OnlineCardRoomSnapshot = {
      ...rec.snapshot,
      yourSeat,
      yourHand: priv ? priv.hand : [],
      phom: rec.snapshot.phom
        ? {
            ...rec.snapshot.phom,
            eatableDiscardCard: priv ? priv.eatableDiscardCard : null,
            yourLockedEatCardIds: priv ? priv.lockedEatCardIds : [],
          }
        : undefined,
      serverNow: Date.now(),
    };
    this.options.onServerMessage({ type: 'room_state', snapshot });
  }

  private publishHostedState(roomCode: string): void {
    if (!this.client?.isConnected()) return;
    const pubSnap = this.hostManager.getSnapshotForToken(roomCode, '__public__');
    if (!pubSnap) {
      this.client.publish(this.lobbyTopic(this.gameType, roomCode), '', true);
      this.client.publish(this.stateTopic(roomCode), '', true);
      return;
    }

    const tokens = this.hostManager.getRoomTokens(roomCode);
    const seatPublicIds: Record<number, string | null> = {};
    for (const t of tokens) {
      const snap = this.hostManager.getSnapshotForToken(roomCode, t);
      if (snap && typeof snap.yourSeat === 'number') {
        const pubId = hashRelayPublicId(t, roomCode);
        seatPublicIds[snap.yourSeat] = pubId;
        this.seatTokensByIndex.set(snap.yourSeat, t);
        if (t !== this.playerToken) {
          const handRec: RelayCardPrivateHandRecord = {
            roomCode,
            seatIndex: snap.yourSeat,
            hand: snap.yourHand,
            eatableDiscardCard: snap.phom?.eatableDiscardCard ?? null,
            lockedEatCardIds: snap.phom?.yourLockedEatCardIds ?? [],
            heartbeatAt: Date.now(),
          };
          this.client.publish(this.handTopic(roomCode, pubId), JSON.stringify(handRec), true);
        }
      }
    }

    const stateRec: RelayCardStateRecord = {
      roomCode,
      hostPublicId: hashRelayPublicId(this.playerToken, roomCode),
      seatPublicIds,
      snapshot: {
        ...pubSnap,
        yourSeat: null,
        yourHand: [],
        phom: pubSnap.phom
          ? { ...pubSnap.phom, eatableDiscardCard: null, yourLockedEatCardIds: [] }
          : undefined,
      },
      heartbeatAt: Date.now(),
    };
    this.client.publish(this.stateTopic(roomCode), JSON.stringify(stateRec), true);

    const summary = this.hostManager
      .listPublicRooms(this.gameType)
      .find((r) => r.roomCode === roomCode);
    if (summary) {
      const lobbyRec: RelayCardLobbyRecord = {
        ...summary,
        hostPublicId: hashRelayPublicId(this.playerToken, 'lobby'),
        heartbeatAt: Date.now(),
      };
      this.client.publish(this.lobbyTopic(this.gameType, roomCode), JSON.stringify(lobbyRec), true);
    } else {
      this.client.publish(this.lobbyTopic(this.gameType, roomCode), '', true);
    }
  }

  private scheduleBotStep(roomCode: string): void {
    if (this.botTimer !== null) window.clearTimeout(this.botTimer);
    this.botTimer = window.setTimeout(() => {
      this.botTimer = null;
      if (this.disposed || this.hostedRoomCode !== roomCode) return;
      const stepped = this.hostManager.stepBotIfNeeded(roomCode);
      if (!stepped) return;
      this.publishHostedState(roomCode);
      const local = this.hostManager.getSnapshotForToken(roomCode, this.playerToken);
      if (local) this.options.onServerMessage({ type: 'room_state', snapshot: local });
      if (stepped.needsBotStep) this.scheduleBotStep(roomCode);
    }, 650);
  }

  private startHeartbeat(roomCode: string): void {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = window.setInterval(() => {
      if (this.hostedRoomCode === roomCode) this.publishHostedState(roomCode);
    }, HOST_HEARTBEAT_INTERVAL_MS);
  }

  private handleHostAction(
    roomCode: string,
    senderToken: string,
    senderName: string,
    msg: OnlineCardClientMessage
  ): void {
    let res: CardRoomActionResult | null = null;
    switch (msg.type) {
      case 'join_room':
        res = this.hostManager.joinRoom(senderToken, roomCode, senderName, {
          asSpectator: msg.asSpectator,
          expectedGameType: msg.expectedGameType,
        });
        break;
      case 'leave_room':
        res = this.hostManager.leaveRoom(senderToken, roomCode);
        break;
      case 'set_variant':
        res = this.hostManager.setVariant(senderToken, roomCode, msg.variant);
        break;
      case 'add_bot':
        res = this.hostManager.addBot(senderToken, roomCode);
        break;
      case 'remove_bot':
        res = this.hostManager.removeBot(senderToken, roomCode, msg.seatIndex);
        break;
      case 'start_match':
        res = this.hostManager.startMatch(senderToken, roomCode);
        break;
      case 'tien_len_play':
        res = this.hostManager.tienLenPlay(senderToken, roomCode, msg.cardIds);
        break;
      case 'tien_len_pass':
        res = this.hostManager.tienLenPass(senderToken, roomCode);
        break;
      case 'phom_draw':
        res = this.hostManager.phomDraw(senderToken, roomCode);
        break;
      case 'phom_eat':
        res = this.hostManager.phomEat(senderToken, roomCode);
        break;
      case 'phom_send':
        res = this.hostManager.phomSend(
          senderToken,
          roomCode,
          msg.cardId,
          msg.targetSeat,
          msg.targetMeldIndex
        );
        break;
      case 'phom_finish_send':
        res = this.hostManager.phomFinishSend(senderToken, roomCode);
        break;
      case 'phom_discard':
        res = this.hostManager.phomDiscard(senderToken, roomCode, msg.cardId);
        break;
      case 'request_rematch':
        res = this.hostManager.requestRematch(senderToken, roomCode);
        break;
      case 'send_chat':
        res = this.hostManager.sendChat(senderToken, roomCode, msg.text);
        break;
      default:
        return;
    }

    if (!res.ok) {
      if (senderToken === this.playerToken) {
        this.options.onServerMessage({
          type: 'error',
          code: res.code,
          message: res.message,
          ...(res.targetGameType ? { targetGameType: res.targetGameType } : {}),
        });
      } else if (this.client?.isConnected()) {
        const pub = hashRelayPublicId(senderToken, roomCode);
        this.client.publish(
          this.errTopic(roomCode, pub),
          JSON.stringify({ code: res.code, message: res.message }),
          false
        );
      }
      return;
    }

    this.publishHostedState(roomCode);
    const local = this.hostManager.getSnapshotForToken(roomCode, this.playerToken);
    if (local) this.options.onServerMessage({ type: 'room_state', snapshot: local });
    if (res.needsBotStep) this.scheduleBotStep(roomCode);
  }

  private handlePacket(pkt: MqttIncomingPublish): void {
    const lobbyPrefix = `${RELAY_PREFIX}/lobby/${this.gameType}/`;
    if (pkt.topic.startsWith(lobbyPrefix)) {
      const code = normalizeRoomCode(pkt.topic.slice(lobbyPrefix.length));
      if (!code) return;
      if (!pkt.payload.trim()) {
        this.lobbyMap.delete(code);
        this.emitLobby();
        return;
      }
      try {
        const parsed = JSON.parse(pkt.payload) as RelayCardLobbyRecord;
        if (parsed?.roomCode) {
          this.lobbyMap.set(code, parsed);
          this.emitLobby();
        }
      } catch {
        // Ignore malformed
      }
      return;
    }

    const roomPrefix = `${RELAY_PREFIX}/room/`;
    if (!pkt.topic.startsWith(roomPrefix)) return;
    const rest = pkt.topic.slice(roomPrefix.length);
    const slash = rest.indexOf('/');
    if (slash <= 0) return;
    const code = normalizeRoomCode(rest.slice(0, slash));
    const sub = rest.slice(slash + 1);

    if (sub === 'req' && this.hostedRoomCode === code) {
      try {
        const req = JSON.parse(pkt.payload) as RelayCardRequestEnvelope;
        if (req?.senderToken && req.senderToken !== this.playerToken && req.message) {
          this.handleHostAction(code, req.senderToken, req.playerName, req.message);
        }
      } catch {
        // Ignore malformed
      }
      return;
    }

    const myPub = this.myPubId(code);
    if (sub === `err/${myPub}`) {
      try {
        const err = JSON.parse(pkt.payload) as { code?: string; message?: string };
        if (err?.message) {
          this.options.onServerMessage({
            type: 'error',
            code: err.code ?? 'ERROR',
            message: err.message,
          });
        }
      } catch {
        // Ignore malformed
      }
      return;
    }

    if (sub === `hand/${myPub}`) {
      try {
        if (!pkt.payload.trim()) return;
        this.latestPrivateHand = JSON.parse(pkt.payload) as RelayCardPrivateHandRecord;
        this.emitGuestSnapshot();
      } catch {
        // Ignore malformed
      }
      return;
    }

    if (sub === 'state' && this.hostedRoomCode !== code) {
      if (!pkt.payload.trim()) {
        if (this.activeRoomCode === code) {
          this.activeRoomCode = null;
          this.latestPublicState = null;
          this.latestPrivateHand = null;
          this.options.onServerMessage({ type: 'room_left', roomCode: code });
        }
        return;
      }
      try {
        const rec = JSON.parse(pkt.payload) as RelayCardStateRecord;
        if (rec?.roomCode === code) {
          this.activeRoomCode = code;
          this.latestPublicState = rec;
          this.emitGuestSnapshot();
        }
      } catch {
        // Ignore malformed
      }
    }
  }

  send(msg: OnlineCardClientMessage): void {
    if (this.disposed) return;
    if (msg.type === 'hello') {
      this.updatePlayerName(msg.playerName);
      return;
    }
    if (msg.type === 'subscribe_lobby') {
      this.emitLobby();
      return;
    }
    if (msg.type === 'quick_match') {
      const open = Array.from(this.lobbyMap.values()).find(
        (r) => r.gameType === msg.gameType && r.hasOpenSeat && r.status === 'waiting'
      );
      if (open) {
        this.send({
          type: 'join_room',
          roomCode: open.roomCode,
          playerName: msg.playerName,
          expectedGameType: msg.gameType,
        });
      } else {
        this.send({
          type: 'create_room',
          gameType: msg.gameType,
          playerName: msg.playerName,
          variant: msg.variant,
          maxPlayers: 4,
          isPublic: true,
        });
      }
      return;
    }
    if (msg.type === 'create_room') {
      const res = this.hostManager.createRoom(this.playerToken, msg.playerName, {
        gameType: msg.gameType,
        variant: msg.variant,
        maxPlayers: msg.maxPlayers,
        isPublic: msg.isPublic,
      });
      if (!res.ok) {
        this.options.onServerMessage({ type: 'error', code: res.code, message: res.message });
        return;
      }
      this.hostedRoomCode = res.roomCode;
      this.activeRoomCode = res.roomCode;
      this.client?.subscribe([this.reqTopic(res.roomCode)]);
      this.publishHostedState(res.roomCode);
      this.startHeartbeat(res.roomCode);
      const local = this.hostManager.getSnapshotForToken(res.roomCode, this.playerToken);
      if (local) this.options.onServerMessage({ type: 'room_state', snapshot: local });
      return;
    }
    if (msg.type === 'join_room') {
      const code = extractRoomCodeFromInput(msg.roomCode);
      if (!code) {
        this.options.onServerMessage({
          type: 'error',
          code: 'INVALID_CODE',
          message: 'Mã phòng không hợp lệ.',
        });
        return;
      }
      this.activeRoomCode = code;
      const pub = this.myPubId(code);
      this.client?.subscribe([
        this.stateTopic(code),
        this.handTopic(code, pub),
        this.errTopic(code, pub),
      ]);
      const env: RelayCardRequestEnvelope = {
        senderToken: this.playerToken,
        playerName: this.playerName,
        message: { ...msg, roomCode: code },
      };
      this.client?.publish(this.reqTopic(code), JSON.stringify(env), false);
      return;
    }

    const code = normalizeRoomCode(
      'roomCode' in msg && msg.roomCode ? msg.roomCode : this.activeRoomCode ?? ''
    );
    if (!code) return;
    if (msg.type === 'leave_room' && this.hostedRoomCode === code) {
      if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
      if (this.botTimer !== null) window.clearTimeout(this.botTimer);
      this.hostManager.leaveRoom(this.playerToken, code);
      this.client?.publish(this.lobbyTopic(this.gameType, code), '', true);
      this.client?.publish(this.stateTopic(code), '', true);
      this.hostedRoomCode = null;
      this.activeRoomCode = null;
      this.options.onServerMessage({ type: 'room_left', roomCode: code });
      return;
    }
    if (this.hostedRoomCode === code) {
      this.handleHostAction(code, this.playerToken, this.playerName, msg);
      return;
    }
    const env: RelayCardRequestEnvelope = {
      senderToken: this.playerToken,
      playerName: this.playerName,
      message: msg,
    };
    this.client?.publish(this.reqTopic(code), JSON.stringify(env), false);
    if (msg.type === 'leave_room') {
      this.activeRoomCode = null;
      this.latestPublicState = null;
      this.latestPrivateHand = null;
      this.options.onServerMessage({ type: 'room_left', roomCode: code });
    }
  }

  destroy(): void {
    this.disposed = true;
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    if (this.botTimer !== null) window.clearTimeout(this.botTimer);
    if (this.lobbyPruneTimer !== null) window.clearInterval(this.lobbyPruneTimer);
    if (this.hostedRoomCode && this.client?.isConnected()) {
      this.client.publish(this.lobbyTopic(this.gameType, this.hostedRoomCode), '', true);
      this.client.publish(this.stateTopic(this.hostedRoomCode), '', true);
    }
    this.client?.close();
    this.client = null;
  }
}
