import {
  extractRoomCodeFromInput,
  normalizeRoomCode,
  sanitizeChatText,
  sanitizePlayerName,
} from './onlineBoardProtocol.ts';
import {
  getCardGameLabel,
  type OnlineCardChatMessage,
  type OnlineCardGameType,
  type OnlineCardPlayerPublic,
  type OnlineCardRoomSnapshot,
  type OnlineCardRoomStatus,
  type OnlineCardRoomSummary,
} from './onlineCardProtocol.ts';
import {
  canEatPhomDiscard,
  choosePhomAiAction,
  createInitialPhomState,
  discardPhomCard,
  drawPhomFromDeck,
  eatPhomDiscard,
  finishPhomMeldSendPhase,
  type PhomGameState,
  sendPhomCardToMeld,
} from './phomEngine.ts';
import {
  chooseTienLenAiMove,
  createInitialTienLenState,
  passTienLenTurn,
  playTienLenCards,
  type PlayingCard,
  type TienLenGameState,
  type TienLenVariant,
} from './tienLenEngine.ts';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_SPECTATORS_PER_ROOM = 12;
const MAX_CHAT_HISTORY = 40;
const CHAT_RATE_WINDOW_MS = 8_000;
const CHAT_RATE_MAX_MSGS = 5;
const WAITING_ROOM_TTL_MS = 25 * 60_000;
const FINISHED_ROOM_TTL_MS = 20 * 60_000;

const BOT_NAMES = ['Bot Hải', 'Bot Minh', 'Bot Thảo', 'Bot Quân', 'Bot Linh'];

interface InternalSeat {
  seatIndex: number;
  token: string | null;
  name: string;
  isBot: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  left: boolean;
  score: number;
}

interface InternalSpectator {
  token: string;
  name: string;
  connected: boolean;
}

interface InternalCardRoom {
  roomCode: string;
  gameType: OnlineCardGameType;
  variant: TienLenVariant;
  status: OnlineCardRoomStatus;
  isPublic: boolean;
  maxPlayers: number;
  hostToken: string;
  hostName: string;
  seats: InternalSeat[];
  spectators: Map<string, InternalSpectator>;
  matchNumber: number;
  previousWinnerSeat: number | null;
  rematchRequests: Set<number>;
  chat: OnlineCardChatMessage[];
  chatTimestampsByToken: Map<string, number[]>;
  createdAt: number;
  updatedAt: number;
  tienLen?: TienLenGameState;
  phom?: PhomGameState;
}

export interface CardRoomActionOk {
  ok: true;
  roomCode: string;
  affectedTokens: string[];
  broadcastLobby: boolean;
  needsBotStep: boolean;
  extraAffectedRooms?: Array<{ roomCode: string; affectedTokens: string[] }>;
}

export interface CardRoomActionErr {
  ok: false;
  code: string;
  message: string;
  targetGameType?: OnlineCardGameType;
}

export type CardRoomActionResult = CardRoomActionOk | CardRoomActionErr;

export interface PersistedCardRoom {
  roomCode: string;
  gameType: OnlineCardGameType;
  variant: TienLenVariant;
  status: OnlineCardRoomStatus;
  isPublic: boolean;
  maxPlayers: number;
  hostToken: string;
  hostName: string;
  seats: InternalSeat[];
  matchNumber: number;
  previousWinnerSeat: number | null;
  rematchRequests: number[];
  chat: OnlineCardChatMessage[];
  createdAt: number;
  updatedAt: number;
  tienLen?: TienLenGameState;
  phom?: PhomGameState;
}

export interface OnlineCardRoomManagerOptions {
  now?: () => number;
  random?: () => number;
  roomCodeLength?: number;
}

export class OnlineCardRoomManager {
  private rooms = new Map<string, InternalCardRoom>();
  private tokenToRoom = new Map<string, string>();
  private nowFn: () => number;
  private randomFn: () => number;
  private roomCodeLength: number;
  private chatSeq = 0;

  constructor(options: OnlineCardRoomManagerOptions = {}) {
    this.nowFn = options.now ?? (() => Date.now());
    this.randomFn = options.random ?? (() => Math.random());
    this.roomCodeLength = options.roomCodeLength ?? 6;
  }

  private generateUniqueRoomCode(): string {
    for (let attempt = 0; attempt < 32; attempt++) {
      let code = '';
      for (let i = 0; i < this.roomCodeLength; i++) {
        const idx =
          Math.floor(this.randomFn() * ROOM_CODE_ALPHABET.length) %
          ROOM_CODE_ALPHABET.length;
        code += ROOM_CODE_ALPHABET[idx];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `C${Date.now().toString(36).toUpperCase().slice(-5)}`;
  }

  private collectRoomTokens(room: InternalCardRoom): string[] {
    const out: string[] = [];
    for (const seat of room.seats) {
      if (seat.token && !seat.isBot) out.push(seat.token);
    }
    for (const t of room.spectators.keys()) out.push(t);
    return out;
  }

  private getHumanSeatIndex(room: InternalCardRoom, token: string): number {
    const idx = room.seats.findIndex((s) => !s.isBot && s.token === token);
    return idx;
  }

  private getActiveTurnSeat(room: InternalCardRoom): number | null {
    if (room.status !== 'playing') return null;
    if (room.gameType === 'tien_len' && room.tienLen && !room.tienLen.result) {
      return room.tienLen.activeSeat;
    }
    if (room.gameType === 'phom' && room.phom && !room.phom.result) {
      return room.phom.activeSeat;
    }
    return null;
  }

  private shouldBotStep(room: InternalCardRoom): boolean {
    const active = this.getActiveTurnSeat(room);
    if (active === null) return false;
    const seat = room.seats[active];
    return Boolean(seat && seat.isBot);
  }

  private isRoomEmptyOfHumans(room: InternalCardRoom): boolean {
    const hasHuman = room.seats.some((s) => !s.isBot && Boolean(s.token) && !s.left);
    return !hasHuman && room.spectators.size === 0;
  }

  private reassignHostIfNeeded(room: InternalCardRoom): void {
    const stillHost = room.seats.find(
      (s) => !s.isBot && !s.left && s.token === room.hostToken
    );
    if (stillHost) return;
    const nextHuman = room.seats.find((s) => !s.isBot && !s.left && s.token);
    if (nextHuman && nextHuman.token) {
      room.hostToken = nextHuman.token;
      room.hostName = nextHuman.name;
    }
  }

  getPlayerRoomCode(token: string): string | null {
    return this.tokenToRoom.get(token) ?? null;
  }

  getRoomTokens(roomCode: string): string[] {
    const room = this.rooms.get(normalizeRoomCode(roomCode));
    return room ? this.collectRoomTokens(room) : [];
  }

  listPublicRooms(gameType?: OnlineCardGameType): OnlineCardRoomSummary[] {
    const out: OnlineCardRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic || room.status === 'finished') continue;
      if (gameType && room.gameType !== gameType) continue;
      const activeHumans = room.seats.filter((s) => !s.isBot && !s.left && s.token).length;
      if (activeHumans === 0) continue;
      const botCount = room.seats.filter((s) => s.isBot).length;
      const playerCount = room.seats.length;
      out.push({
        roomCode: room.roomCode,
        gameType: room.gameType,
        ...(room.gameType === 'tien_len' ? { variant: room.variant } : {}),
        hostName: room.hostName,
        status: room.status,
        isPublic: room.isPublic,
        maxPlayers: room.maxPlayers,
        playerCount,
        botCount,
        spectatorCount: room.spectators.size,
        hasOpenSeat: room.status === 'waiting' && room.seats.length < room.maxPlayers,
        createdAt: room.createdAt,
      });
    }
    return out.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'waiting' ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
  }

  /**
   * Produces a strictly sanitized snapshot for a single token.
   * NEVER leaks opponents' hands or the undealt Phỏm deck!
   */
  getSnapshotForToken(roomCode: string, token: string): OnlineCardRoomSnapshot | null {
    const room = this.rooms.get(normalizeRoomCode(roomCode));
    if (!room) return null;
    const now = this.nowFn();
    const humanSeatIdx = this.getHumanSeatIndex(room, token);
    const yourSeat: number | 'spectator' | null =
      humanSeatIdx >= 0
        ? humanSeatIdx
        : room.spectators.has(token)
        ? 'spectator'
        : null;
    const hostSeatIdx = Math.max(
      0,
      room.seats.findIndex((s) => !s.isBot && s.token === room.hostToken)
    );

    const players: OnlineCardPlayerPublic[] = room.seats.map((seat) => {
      if (room.gameType === 'tien_len' && room.tienLen) {
        const ps = room.tienLen.players[seat.seatIndex];
        return {
          seatIndex: seat.seatIndex,
          name: seat.name,
          isBot: seat.isBot,
          connected: seat.isBot ? true : seat.connected,
          disconnectedAt: seat.disconnectedAt,
          left: seat.left,
          score: ps?.score ?? seat.score,
          cardCount: ps?.hand.length ?? 0,
          hasPassed: ps?.hasPassed ?? false,
        };
      }
      if (room.gameType === 'phom' && room.phom) {
        const ps = room.phom.players[seat.seatIndex];
        return {
          seatIndex: seat.seatIndex,
          name: seat.name,
          isBot: seat.isBot,
          connected: seat.isBot ? true : seat.connected,
          disconnectedAt: seat.disconnectedAt,
          left: seat.left,
          score: ps?.score ?? seat.score,
          cardCount: ps?.hand.length ?? 0,
          discards: ps ? [...ps.discards] : [],
          discardCount: ps?.discardCount ?? 0,
          eatenCount: ps?.eatenCards.length ?? 0,
          melds: ps ? ps.melds.map((m) => ({ ...m, cards: [...m.cards] })) : [],
          hasLaidMelds: ps?.hasLaidMelds ?? false,
        };
      }
      return {
        seatIndex: seat.seatIndex,
        name: seat.name,
        isBot: seat.isBot,
        connected: seat.isBot ? true : seat.connected,
        disconnectedAt: seat.disconnectedAt,
        left: seat.left,
        score: seat.score,
        cardCount: 0,
      };
    });

    let yourHand: PlayingCard[] = [];
    if (humanSeatIdx >= 0) {
      if (room.gameType === 'tien_len' && room.tienLen) {
        yourHand = [...(room.tienLen.players[humanSeatIdx]?.hand ?? [])];
      } else if (room.gameType === 'phom' && room.phom) {
        yourHand = [...(room.phom.players[humanSeatIdx]?.hand ?? [])];
      }
    }

    let revealedHands: Record<number, PlayingCard[]> | null = null;
    if (room.status === 'finished') {
      revealedHands = {};
      if (room.gameType === 'tien_len' && room.tienLen) {
        for (const p of room.tienLen.players) {
          revealedHands[p.seatIndex] = [...p.hand];
        }
      } else if (room.gameType === 'phom' && room.phom) {
        for (const p of room.phom.players) {
          revealedHands[p.seatIndex] = [...p.hand];
        }
      }
    }

    const eatableDiscardCard =
      room.gameType === 'phom' && room.phom && humanSeatIdx >= 0
        ? canEatPhomDiscard(room.phom, humanSeatIdx)
        : null;
    const yourLockedEatCardIds =
      room.gameType === 'phom' && room.phom && humanSeatIdx >= 0
        ? [...(room.phom.players[humanSeatIdx]?.lockedEatCardIds ?? [])]
        : [];

    return {
      roomCode: room.roomCode,
      gameType: room.gameType,
      ...(room.gameType === 'tien_len' ? { variant: room.variant } : {}),
      status: room.status,
      isPublic: room.isPublic,
      maxPlayers: room.maxPlayers,
      hostSeat: hostSeatIdx,
      yourSeat,
      yourHand,
      revealedHands,
      players,
      spectatorCount: room.spectators.size,
      matchNumber: room.matchNumber,
      rematchRequests: Array.from(room.rematchRequests),
      chat: [...room.chat],
      serverNow: now,
      tienLen: room.tienLen
        ? {
            variant: room.tienLen.variant,
            activeSeat: room.tienLen.activeSeat,
            tableCombo: room.tienLen.tableCombo,
            lastPlayedBy: room.tienLen.lastPlayedBy,
            roundNumber: room.tienLen.roundNumber,
            firstTurnRequiresLowestCard: room.tienLen.firstTurnRequiresLowestCard,
            lastActionText: room.tienLen.lastActionText,
            chopFlash: room.tienLen.chopFlash,
            result: room.tienLen.result,
          }
        : undefined,
      phom: room.phom
        ? {
            activeSeat: room.phom.activeSeat,
            lastDiscardBy: room.phom.lastDiscardBy,
            phase: room.phom.phase,
            roundNumber: room.phom.roundNumber,
            deckCount: room.phom.deck.length,
            lastActionText: room.phom.lastActionText,
            result: room.phom.result,
            eatableDiscardCard,
            yourLockedEatCardIds,
          }
        : undefined,
    };
  }

  private leaveCurrentIfAny(
    token: string
  ): { roomCode: string; affectedTokens: string[] } | null {
    const cur = this.tokenToRoom.get(token);
    if (!cur) return null;
    const res = this.leaveRoom(token, cur);
    if (!res.ok) return null;
    return { roomCode: res.roomCode, affectedTokens: res.affectedTokens };
  }

  createRoom(
    token: string,
    rawPlayerName: string,
    options: {
      gameType: OnlineCardGameType;
      variant?: TienLenVariant;
      maxPlayers?: number;
      isPublic?: boolean;
    }
  ): CardRoomActionResult {
    const prevLeave = this.leaveCurrentIfAny(token);
    const now = this.nowFn();
    const playerName = sanitizePlayerName(rawPlayerName, 'Bài Thủ');
    const maxPlayers = Math.max(2, Math.min(4, Math.floor(options.maxPlayers ?? 4)));
    const roomCode = this.generateUniqueRoomCode();

    const room: InternalCardRoom = {
      roomCode,
      gameType: options.gameType,
      variant: options.variant === 'bac' ? 'bac' : 'nam',
      status: 'waiting',
      isPublic: options.isPublic ?? true,
      maxPlayers,
      hostToken: token,
      hostName: playerName,
      seats: [
        {
          seatIndex: 0,
          token,
          name: playerName,
          isBot: false,
          connected: true,
          disconnectedAt: null,
          left: false,
          score: 0,
        },
      ],
      spectators: new Map(),
      matchNumber: 1,
      previousWinnerSeat: null,
      rematchRequests: new Set(),
      chat: [],
      chatTimestampsByToken: new Map(),
      createdAt: now,
      updatedAt: now,
    };

    this.rooms.set(roomCode, room);
    this.tokenToRoom.set(token, roomCode);

    return {
      ok: true,
      roomCode,
      affectedTokens: [token],
      broadcastLobby: true,
      needsBotStep: false,
      extraAffectedRooms: prevLeave ? [prevLeave] : undefined,
    };
  }

  joinRoom(
    token: string,
    rawRoomCode: string,
    rawPlayerName: string,
    options: { asSpectator?: boolean; expectedGameType?: OnlineCardGameType } = {}
  ): CardRoomActionResult {
    const roomCode = extractRoomCodeFromInput(rawRoomCode);
    if (!roomCode) {
      return { ok: false, code: 'INVALID_CODE', message: 'Mã phòng không hợp lệ.' };
    }
    const room = this.rooms.get(roomCode);
    if (!room) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        message: `Không tìm thấy phòng #${roomCode}.`,
      };
    }
    if (options.expectedGameType && room.gameType !== options.expectedGameType) {
      const label = getCardGameLabel(room.gameType);
      return {
        ok: false,
        code: 'GAME_MISMATCH',
        message: `Phòng #${roomCode} là bàn ${label}.`,
        targetGameType: room.gameType,
      };
    }

    const now = this.nowFn();
    const playerName = sanitizePlayerName(rawPlayerName, 'Bài Thủ');

    // Reconnect if already seated
    const existingIdx = this.getHumanSeatIndex(room, token);
    if (existingIdx >= 0) {
      const seat = room.seats[existingIdx];
      seat.name = playerName;
      seat.connected = true;
      seat.disconnectedAt = null;
      seat.left = false;
      this.tokenToRoom.set(token, roomCode);
      room.updatedAt = now;
      return {
        ok: true,
        roomCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: true,
        needsBotStep: this.shouldBotStep(room),
      };
    }

    if (room.spectators.has(token)) {
      room.spectators.get(token)!.connected = true;
      room.spectators.get(token)!.name = playerName;
      this.tokenToRoom.set(token, roomCode);
      return {
        ok: true,
        roomCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: false,
        needsBotStep: false,
      };
    }

    const canSit =
      !options.asSpectator &&
      room.status === 'waiting' &&
      room.seats.length < room.maxPlayers;

    if (!canSit) {
      if (!options.asSpectator) {
        return {
          ok: false,
          code: 'ROOM_FULL',
          message:
            room.status === 'waiting'
              ? `Phòng #${roomCode} đã đủ ${room.maxPlayers} người.`
              : `Bàn #${roomCode} đang đánh — bạn có thể chọn Xem.`,
        };
      }
      if (room.spectators.size >= MAX_SPECTATORS_PER_ROOM) {
        return {
          ok: false,
          code: 'SPECTATORS_FULL',
          message: 'Phòng đã đầy khán giả.',
        };
      }
      const prevLeave = this.leaveCurrentIfAny(token);
      room.spectators.set(token, { token, name: playerName, connected: true });
      this.tokenToRoom.set(token, roomCode);
      room.updatedAt = now;
      return {
        ok: true,
        roomCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: true,
        needsBotStep: false,
        extraAffectedRooms: prevLeave ? [prevLeave] : undefined,
      };
    }

    const prevLeave = this.leaveCurrentIfAny(token);
    room.seats.push({
      seatIndex: room.seats.length,
      token,
      name: playerName,
      isBot: false,
      connected: true,
      disconnectedAt: null,
      left: false,
      score: 0,
    });
    this.tokenToRoom.set(token, roomCode);
    room.updatedAt = now;

    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: true,
      needsBotStep: false,
      extraAffectedRooms: prevLeave ? [prevLeave] : undefined,
    };
  }

  quickMatch(
    token: string,
    gameType: OnlineCardGameType,
    rawPlayerName: string,
    variant: TienLenVariant = 'nam'
  ): CardRoomActionResult {
    const open = this.listPublicRooms(gameType).filter((s) => s.hasOpenSeat);
    const match =
      (gameType === 'tien_len'
        ? open.find((r) => r.variant === variant)
        : open[0]) ?? open[0];
    if (match) {
      return this.joinRoom(token, match.roomCode, rawPlayerName, {
        expectedGameType: gameType,
      });
    }
    return this.createRoom(token, rawPlayerName, {
      gameType,
      variant,
      maxPlayers: 4,
      isPublic: true,
    });
  }

  leaveRoom(token: string, rawRoomCode?: string): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode ?? this.tokenToRoom.get(token) ?? '');
    if (!roomCode) {
      return { ok: false, code: 'NOT_IN_ROOM', message: 'Bạn không ở trong phòng.' };
    }
    const room = this.rooms.get(roomCode);
    this.tokenToRoom.delete(token);
    if (!room) {
      return {
        ok: true,
        roomCode,
        affectedTokens: [],
        broadcastLobby: false,
        needsBotStep: false,
      };
    }

    const now = this.nowFn();
    room.updatedAt = now;

    if (room.spectators.has(token)) {
      room.spectators.delete(token);
      if (this.isRoomEmptyOfHumans(room)) this.rooms.delete(roomCode);
      return {
        ok: true,
        roomCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: true,
        needsBotStep: false,
      };
    }

    const idx = this.getHumanSeatIndex(room, token);
    if (idx < 0) {
      return {
        ok: true,
        roomCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: false,
        needsBotStep: false,
      };
    }

    if (room.status === 'waiting') {
      room.seats.splice(idx, 1);
      room.seats.forEach((s, i) => {
        s.seatIndex = i;
      });
    } else {
      // Mid-match or finished: convert seat to Bot AI so remaining players finish cleanly!
      const seat = room.seats[idx];
      seat.left = true;
      seat.connected = false;
      seat.token = null;
      seat.isBot = true;
      seat.name = `${seat.name} (Bot)`;
      if (room.tienLen?.players[idx]) {
        room.tienLen.players[idx].isBot = true;
        room.tienLen.players[idx].name = seat.name;
      }
      if (room.phom?.players[idx]) {
        room.phom.players[idx].isBot = true;
        room.phom.players[idx].name = seat.name;
      }
    }

    if (this.isRoomEmptyOfHumans(room)) {
      this.rooms.delete(roomCode);
      return {
        ok: true,
        roomCode,
        affectedTokens: [],
        broadcastLobby: true,
        needsBotStep: false,
      };
    }

    this.reassignHostIfNeeded(room);
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: true,
      needsBotStep: this.shouldBotStep(room),
    };
  }

  setVariant(
    token: string,
    rawRoomCode: string,
    variant: TienLenVariant
  ): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không tồn tại.' };
    if (room.gameType !== 'tien_len') {
      return { ok: false, code: 'UNSUPPORTED', message: 'Chỉ bàn Tiến Lên mới đổi luật Nam/Bắc.' };
    }
    if (room.status !== 'waiting') {
      return { ok: false, code: 'ALREADY_STARTED', message: 'Chỉ đổi luật khi chưa chia bài.' };
    }
    if (room.hostToken !== token) {
      return { ok: false, code: 'HOST_ONLY', message: 'Chỉ chủ phòng mới đổi được luật chơi.' };
    }
    room.variant = variant === 'bac' ? 'bac' : 'nam';
    room.updatedAt = this.nowFn();
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: true,
      needsBotStep: false,
    };
  }

  addBot(token: string, rawRoomCode: string): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không tồn tại.' };
    if (room.status !== 'waiting') {
      return { ok: false, code: 'ALREADY_STARTED', message: 'Chỉ thêm Bot khi phòng đang chờ.' };
    }
    if (room.hostToken !== token) {
      return { ok: false, code: 'HOST_ONLY', message: 'Chỉ chủ phòng mới thêm được Bot.' };
    }
    if (room.seats.length >= room.maxPlayers) {
      return { ok: false, code: 'ROOM_FULL', message: 'Bàn đã đủ người.' };
    }

    const usedNames = new Set(room.seats.map((s) => s.name));
    const botName =
      BOT_NAMES.find((n) => !usedNames.has(n)) ?? `Bot ${room.seats.length + 1}`;
    room.seats.push({
      seatIndex: room.seats.length,
      token: null,
      name: botName,
      isBot: true,
      connected: true,
      disconnectedAt: null,
      left: false,
      score: 0,
    });
    room.updatedAt = this.nowFn();
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: true,
      needsBotStep: false,
    };
  }

  removeBot(
    token: string,
    rawRoomCode: string,
    seatIndex?: number
  ): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không tồn tại.' };
    if (room.status !== 'waiting') {
      return { ok: false, code: 'ALREADY_STARTED', message: 'Chỉ gỡ Bot khi đang ở phòng chờ.' };
    }
    if (room.hostToken !== token) {
      return { ok: false, code: 'HOST_ONLY', message: 'Chỉ chủ phòng mới gỡ được Bot.' };
    }
    const targetIdx =
      typeof seatIndex === 'number'
        ? room.seats.findIndex((s) => s.seatIndex === seatIndex && s.isBot)
        : (() => {
            for (let i = room.seats.length - 1; i >= 0; i--) {
              if (room.seats[i].isBot) return i;
            }
            return -1;
          })();
    if (targetIdx < 0) {
      return { ok: false, code: 'NO_BOT', message: 'Không có Bot nào để gỡ.' };
    }
    room.seats.splice(targetIdx, 1);
    room.seats.forEach((s, i) => {
      s.seatIndex = i;
    });
    room.updatedAt = this.nowFn();
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: true,
      needsBotStep: false,
    };
  }

  private dealNewRound(room: InternalCardRoom): void {
    const now = this.nowFn();
    room.rematchRequests.clear();
    room.status = 'playing';
    room.updatedAt = now;

    if (room.gameType === 'tien_len') {
      const state = createInitialTienLenState({
        variant: room.variant,
        players: room.seats.map((s) => ({
          name: s.name,
          isBot: s.isBot,
          score: s.score,
        })),
        roundNumber: room.matchNumber,
        previousWinnerSeat: room.previousWinnerSeat,
        rng: this.randomFn,
      });
      room.tienLen = state;
      if (state.result) {
        this.finishMatchFromEngineResult(room, state.result.winnerSeat);
      }
    } else {
      const state = createInitialPhomState({
        players: room.seats.map((s) => ({
          name: s.name,
          isBot: s.isBot,
          score: s.score,
        })),
        previousWinnerSeat: room.previousWinnerSeat,
        rng: this.randomFn,
      });
      room.phom = state;
    }
  }

  private finishMatchFromEngineResult(
    room: InternalCardRoom,
    winnerSeat: number
  ): void {
    room.status = 'finished';
    room.previousWinnerSeat = winnerSeat;
    if (room.gameType === 'tien_len' && room.tienLen) {
      for (const p of room.tienLen.players) {
        if (room.seats[p.seatIndex]) room.seats[p.seatIndex].score = p.score;
      }
    } else if (room.gameType === 'phom' && room.phom) {
      for (const p of room.phom.players) {
        if (room.seats[p.seatIndex]) room.seats[p.seatIndex].score = p.score;
      }
    }
  }

  startMatch(token: string, rawRoomCode: string): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không tồn tại.' };
    if (room.status !== 'waiting') {
      return { ok: false, code: 'ALREADY_STARTED', message: 'Ván bài đã bắt đầu.' };
    }
    if (room.hostToken !== token) {
      return { ok: false, code: 'HOST_ONLY', message: 'Chỉ chủ phòng mới bắt đầu ván.' };
    }
    if (room.seats.length < 2) {
      return {
        ok: false,
        code: 'NEED_MORE_PLAYERS',
        message: 'Cần ít nhất 2 người (hoặc thêm Bot AI) để chia bài.',
      };
    }

    this.dealNewRound(room);
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: true,
      needsBotStep: this.shouldBotStep(room),
    };
  }

  tienLenPlay(
    token: string,
    rawRoomCode: string,
    cardIds: string[]
  ): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room || room.gameType !== 'tien_len' || !room.tienLen) {
      return { ok: false, code: 'INVALID_ROOM', message: 'Phòng Tiến Lên không hợp lệ.' };
    }
    const seat = this.getHumanSeatIndex(room, token);
    if (seat < 0) return { ok: false, code: 'NOT_A_PLAYER', message: 'Bạn không ngồi trong bàn.' };
    if (!Array.isArray(cardIds) || cardIds.length === 0) {
      return { ok: false, code: 'EMPTY_CARDS', message: 'Hãy chọn ít nhất 1 lá bài.' };
    }

    const res = playTienLenCards(room.tienLen, seat, cardIds);
    if (!res.ok) return { ok: false, code: 'ILLEGAL_MOVE', message: res.message };

    room.tienLen = res.nextState;
    room.updatedAt = this.nowFn();
    if (room.tienLen.result) {
      this.finishMatchFromEngineResult(room, room.tienLen.result.winnerSeat);
    }

    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: room.status === 'finished',
      needsBotStep: this.shouldBotStep(room),
    };
  }

  tienLenPass(token: string, rawRoomCode: string): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room || room.gameType !== 'tien_len' || !room.tienLen) {
      return { ok: false, code: 'INVALID_ROOM', message: 'Phòng Tiến Lên không hợp lệ.' };
    }
    const seat = this.getHumanSeatIndex(room, token);
    if (seat < 0) return { ok: false, code: 'NOT_A_PLAYER', message: 'Bạn không ngồi trong bàn.' };

    const res = passTienLenTurn(room.tienLen, seat);
    if (!res.ok) return { ok: false, code: 'ILLEGAL_MOVE', message: res.message };

    room.tienLen = res.nextState;
    room.updatedAt = this.nowFn();
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: false,
      needsBotStep: this.shouldBotStep(room),
    };
  }

  phomDraw(token: string, rawRoomCode: string): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room || room.gameType !== 'phom' || !room.phom) {
      return { ok: false, code: 'INVALID_ROOM', message: 'Phòng Phỏm không hợp lệ.' };
    }
    const seat = this.getHumanSeatIndex(room, token);
    if (seat < 0) return { ok: false, code: 'NOT_A_PLAYER', message: 'Bạn không ngồi trong bàn.' };

    const res = drawPhomFromDeck(room.phom, seat);
    if (!res.ok) return { ok: false, code: 'ILLEGAL_MOVE', message: res.message };

    room.phom = res.nextState;
    room.updatedAt = this.nowFn();
    if (room.phom.result) {
      this.finishMatchFromEngineResult(room, room.phom.result.winnerSeat);
    }
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: room.status === 'finished',
      needsBotStep: this.shouldBotStep(room),
    };
  }

  phomEat(token: string, rawRoomCode: string): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room || room.gameType !== 'phom' || !room.phom) {
      return { ok: false, code: 'INVALID_ROOM', message: 'Phòng Phỏm không hợp lệ.' };
    }
    const seat = this.getHumanSeatIndex(room, token);
    if (seat < 0) return { ok: false, code: 'NOT_A_PLAYER', message: 'Bạn không ngồi trong bàn.' };

    const res = eatPhomDiscard(room.phom, seat);
    if (!res.ok) return { ok: false, code: 'ILLEGAL_MOVE', message: res.message };

    room.phom = res.nextState;
    room.updatedAt = this.nowFn();
    if (room.phom.result) {
      this.finishMatchFromEngineResult(room, room.phom.result.winnerSeat);
    }
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: room.status === 'finished',
      needsBotStep: this.shouldBotStep(room),
    };
  }

  phomSend(
    token: string,
    rawRoomCode: string,
    cardId: string,
    targetSeat: number,
    targetMeldIndex: number
  ): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room || room.gameType !== 'phom' || !room.phom) {
      return { ok: false, code: 'INVALID_ROOM', message: 'Phòng Phỏm không hợp lệ.' };
    }
    const seat = this.getHumanSeatIndex(room, token);
    if (seat < 0) return { ok: false, code: 'NOT_A_PLAYER', message: 'Bạn không ngồi trong bàn.' };

    const res = sendPhomCardToMeld(
      room.phom,
      seat,
      cardId,
      targetSeat,
      targetMeldIndex
    );
    if (!res.ok) return { ok: false, code: 'ILLEGAL_MOVE', message: res.message };

    room.phom = res.nextState;
    room.updatedAt = this.nowFn();
    if (room.phom.result) {
      this.finishMatchFromEngineResult(room, room.phom.result.winnerSeat);
    }
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: room.status === 'finished',
      needsBotStep: this.shouldBotStep(room),
    };
  }

  phomFinishSend(token: string, rawRoomCode: string): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room || room.gameType !== 'phom' || !room.phom) {
      return { ok: false, code: 'INVALID_ROOM', message: 'Phòng Phỏm không hợp lệ.' };
    }
    const seat = this.getHumanSeatIndex(room, token);
    if (seat < 0) return { ok: false, code: 'NOT_A_PLAYER', message: 'Bạn không ngồi trong bàn.' };

    const res = finishPhomMeldSendPhase(room.phom, seat);
    if (!res.ok) return { ok: false, code: 'ILLEGAL_MOVE', message: res.message };

    room.phom = res.nextState;
    room.updatedAt = this.nowFn();
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: false,
      needsBotStep: this.shouldBotStep(room),
    };
  }

  phomDiscard(
    token: string,
    rawRoomCode: string,
    cardId: string
  ): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room || room.gameType !== 'phom' || !room.phom) {
      return { ok: false, code: 'INVALID_ROOM', message: 'Phòng Phỏm không hợp lệ.' };
    }
    const seat = this.getHumanSeatIndex(room, token);
    if (seat < 0) return { ok: false, code: 'NOT_A_PLAYER', message: 'Bạn không ngồi trong bàn.' };

    const res = discardPhomCard(room.phom, seat, cardId);
    if (!res.ok) return { ok: false, code: 'ILLEGAL_MOVE', message: res.message };

    room.phom = res.nextState;
    room.updatedAt = this.nowFn();
    if (room.phom.result) {
      this.finishMatchFromEngineResult(room, room.phom.result.winnerSeat);
    }
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: room.status === 'finished',
      needsBotStep: this.shouldBotStep(room),
    };
  }

  /**
   * Executes one AI step if it's currently a Bot seat's turn.
   */
  stepBotIfNeeded(rawRoomCode: string): CardRoomActionOk | null {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room || room.status !== 'playing') return null;
    const active = this.getActiveTurnSeat(room);
    if (active === null || !room.seats[active]?.isBot) return null;

    if (room.gameType === 'tien_len' && room.tienLen) {
      const move = chooseTienLenAiMove(room.tienLen, active, 2);
      if (move.type === 'play' && move.cardIds.length > 0) {
        const played = playTienLenCards(room.tienLen, active, move.cardIds);
        if (played.ok) {
          room.tienLen = played.nextState;
        } else {
          const passed = passTienLenTurn(room.tienLen, active);
          if (passed.ok) room.tienLen = passed.nextState;
        }
      } else {
        const passed = passTienLenTurn(room.tienLen, active);
        if (passed.ok) room.tienLen = passed.nextState;
      }
      if (room.tienLen.result) {
        this.finishMatchFromEngineResult(room, room.tienLen.result.winnerSeat);
      }
    } else if (room.gameType === 'phom' && room.phom) {
      const action = choosePhomAiAction(room.phom, active);
      if (action.type === 'eat') {
        const r = eatPhomDiscard(room.phom, active);
        if (r.ok) room.phom = r.nextState;
      } else if (action.type === 'draw') {
        const r = drawPhomFromDeck(room.phom, active);
        if (r.ok) room.phom = r.nextState;
      } else if (action.type === 'send') {
        const r = sendPhomCardToMeld(
          room.phom,
          active,
          action.cardId,
          action.targetSeat,
          action.targetMeldIndex
        );
        if (r.ok) room.phom = r.nextState;
      } else if (action.type === 'finish_send') {
        const r = finishPhomMeldSendPhase(room.phom, active);
        if (r.ok) room.phom = r.nextState;
      } else {
        const r = discardPhomCard(room.phom, active, action.cardId);
        if (r.ok) room.phom = r.nextState;
      }
      if (room.phom.result) {
        this.finishMatchFromEngineResult(room, room.phom.result.winnerSeat);
      }
    }

    room.updatedAt = this.nowFn();
    const isFinished: boolean = room.status !== 'playing';
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: isFinished,
      needsBotStep: this.shouldBotStep(room),
    };
  }

  requestRematch(token: string, rawRoomCode: string): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không tồn tại.' };
    if (room.status !== 'finished') {
      return { ok: false, code: 'NOT_FINISHED', message: 'Ván bài chưa kết thúc.' };
    }
    const seat = this.getHumanSeatIndex(room, token);
    if (seat < 0) return { ok: false, code: 'NOT_A_PLAYER', message: 'Bạn không ngồi trong bàn.' };

    room.rematchRequests.add(seat);
    const activeHumans = room.seats.filter((s) => !s.isBot && !s.left && s.token);
    const allReady = activeHumans.every((s) => room.rematchRequests.has(s.seatIndex));

    if (allReady) {
      room.matchNumber += 1;
      this.dealNewRound(room);
    }

    const isPlaying: boolean = room.status !== 'finished';
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: isPlaying,
      needsBotStep: this.shouldBotStep(room),
    };
  }

  sendChat(
    token: string,
    rawRoomCode: string,
    rawText: string
  ): CardRoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không tồn tại.' };
    const text = sanitizeChatText(rawText);
    if (!text) return { ok: false, code: 'EMPTY_CHAT', message: 'Tin nhắn trống.' };

    const seatIdx = this.getHumanSeatIndex(room, token);
    let senderName = 'Khán giả';
    let senderSeat: number | 'spectator' = 'spectator';
    if (seatIdx >= 0) {
      senderName = room.seats[seatIdx].name;
      senderSeat = seatIdx;
    } else if (room.spectators.has(token)) {
      senderName = room.spectators.get(token)!.name;
    } else {
      return { ok: false, code: 'NOT_IN_ROOM', message: 'Bạn không ở trong phòng này.' };
    }

    const now = this.nowFn();
    const recent = (room.chatTimestampsByToken.get(token) ?? []).filter(
      (ts) => now - ts < CHAT_RATE_WINDOW_MS
    );
    if (recent.length >= CHAT_RATE_MAX_MSGS) {
      return {
        ok: false,
        code: 'RATE_LIMITED',
        message: 'Bạn nhắn quá nhanh, vui lòng chờ vài giây.',
      };
    }
    recent.push(now);
    room.chatTimestampsByToken.set(token, recent);

    this.chatSeq += 1;
    room.chat.push({
      id: `cmsg-${now}-${this.chatSeq}`,
      senderName,
      senderSeat,
      text,
      createdAt: now,
    });
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
    }
    room.updatedAt = now;

    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: false,
      needsBotStep: false,
    };
  }

  markConnected(
    token: string,
    connected: boolean
  ): { roomCode: string; affectedTokens: string[] } | null {
    const roomCode = this.tokenToRoom.get(token);
    if (!roomCode) return null;
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const now = this.nowFn();
    const seatIdx = this.getHumanSeatIndex(room, token);
    if (seatIdx >= 0) {
      room.seats[seatIdx].connected = connected;
      room.seats[seatIdx].disconnectedAt = connected ? null : now;
      room.updatedAt = now;
      return { roomCode, affectedTokens: this.collectRoomTokens(room) };
    }
    const spec = room.spectators.get(token);
    if (spec) {
      spec.connected = connected;
      return { roomCode, affectedTokens: this.collectRoomTokens(room) };
    }
    return null;
  }

  updatePlayerName(
    token: string,
    rawName: string
  ): { roomCode: string; affectedTokens: string[] } | null {
    const roomCode = this.tokenToRoom.get(token);
    if (!roomCode) return null;
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const name = sanitizePlayerName(rawName, 'Bài Thủ');
    const seatIdx = this.getHumanSeatIndex(room, token);
    if (seatIdx >= 0) {
      room.seats[seatIdx].name = name;
      if (room.hostToken === token) room.hostName = name;
      if (room.tienLen?.players[seatIdx]) room.tienLen.players[seatIdx].name = name;
      if (room.phom?.players[seatIdx]) room.phom.players[seatIdx].name = name;
      return { roomCode, affectedTokens: this.collectRoomTokens(room) };
    }
    if (room.spectators.has(token)) {
      room.spectators.get(token)!.name = name;
      return { roomCode, affectedTokens: this.collectRoomTokens(room) };
    }
    return null;
  }

  pruneExpiredRooms(): boolean {
    const now = this.nowFn();
    let changed = false;
    for (const [roomCode, room] of this.rooms.entries()) {
      const idleMs = now - room.updatedAt;
      if (
        this.isRoomEmptyOfHumans(room) ||
        (room.status === 'waiting' && idleMs > WAITING_ROOM_TTL_MS) ||
        (room.status === 'finished' && idleMs > FINISHED_ROOM_TTL_MS)
      ) {
        for (const t of this.collectRoomTokens(room)) {
          if (this.tokenToRoom.get(t) === roomCode) this.tokenToRoom.delete(t);
        }
        this.rooms.delete(roomCode);
        changed = true;
      }
    }
    return changed;
  }

  exportPersistedState(): PersistedCardRoom[] {
    const list: PersistedCardRoom[] = [];
    for (const room of this.rooms.values()) {
      if (this.isRoomEmptyOfHumans(room) || room.status === 'finished') continue;
      list.push({
        roomCode: room.roomCode,
        gameType: room.gameType,
        variant: room.variant,
        status: room.status,
        isPublic: room.isPublic,
        maxPlayers: room.maxPlayers,
        hostToken: room.hostToken,
        hostName: room.hostName,
        seats: room.seats.map((s) => ({ ...s })),
        matchNumber: room.matchNumber,
        previousWinnerSeat: room.previousWinnerSeat,
        rematchRequests: Array.from(room.rematchRequests),
        chat: [...room.chat],
        createdAt: room.createdAt,
        updatedAt: room.updatedAt,
        tienLen: room.tienLen ? structuredClone(room.tienLen) : undefined,
        phom: room.phom ? structuredClone(room.phom) : undefined,
      });
    }
    return list;
  }

  importPersistedState(items: readonly PersistedCardRoom[]): number {
    if (!Array.isArray(items)) return 0;
    const now = this.nowFn();
    let imported = 0;
    for (const item of items) {
      if (
        !item ||
        !item.roomCode ||
        (item.gameType !== 'tien_len' && item.gameType !== 'phom')
      ) {
        continue;
      }
      const code = normalizeRoomCode(item.roomCode);
      if (!code || !Array.isArray(item.seats)) continue;
      const room: InternalCardRoom = {
        roomCode: code,
        gameType: item.gameType,
        variant: item.variant === 'bac' ? 'bac' : 'nam',
        status: item.status === 'playing' ? 'playing' : 'waiting',
        isPublic: Boolean(item.isPublic),
        maxPlayers: Math.max(2, Math.min(4, item.maxPlayers ?? 4)),
        hostToken: item.hostToken ?? '',
        hostName: sanitizePlayerName(item.hostName, 'Bài Thủ'),
        seats: item.seats.map((s: InternalSeat, idx: number) => ({
          ...s,
          seatIndex: idx,
          connected: s.isBot ? true : false,
          disconnectedAt: s.isBot ? null : now,
        })),
        spectators: new Map(),
        matchNumber: item.matchNumber ?? 1,
        previousWinnerSeat: item.previousWinnerSeat ?? null,
        rematchRequests: new Set(item.rematchRequests ?? []),
        chat: Array.isArray(item.chat) ? item.chat.slice(-MAX_CHAT_HISTORY) : [],
        chatTimestampsByToken: new Map(),
        createdAt: item.createdAt ?? now,
        updatedAt: item.updatedAt ?? now,
        tienLen: item.tienLen ? structuredClone(item.tienLen) : undefined,
        phom: item.phom ? structuredClone(item.phom) : undefined,
      };
      if (this.isRoomEmptyOfHumans(room)) continue;
      this.rooms.set(code, room);
      for (const t of this.collectRoomTokens(room)) {
        this.tokenToRoom.set(t, code);
      }
      imported += 1;
    }
    this.pruneExpiredRooms();
    return imported;
  }
}
