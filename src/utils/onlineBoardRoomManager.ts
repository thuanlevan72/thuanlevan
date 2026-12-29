import {
  type BoardCoord as ChessBoardCoord,
  type ChessGameResult,
  type ChessMove,
  type ChessPosition,
  type ChessPromotionType,
  type ChessSide,
  createInitialPosition,
  evaluateGameResult as evaluateChessResult,
  executeMove as executeChessMove,
  getOppositeSide as getOppositeChessSide,
  getPositionRepetitionKey,
} from './chessEngine.ts';
import {
  type BoardCoord as XiangqiBoardCoord,
  createInitialBoard,
  evaluateGameResult as evaluateXiangqiResult,
  executeMove as executeXiangqiMove,
  getOppositeSide as getOppositeXiangqiSide,
  type XiangqiBoard,
  type XiangqiGameResult,
  type XiangqiMove,
  type XiangqiSide,
} from './xiangqiEngine.ts';
import {
  extractRoomCodeFromInput,
  getSeatsForGame,
  getTimeControlConfig,
  normalizeRoomCode,
  type OnlineBoardGameType,
  type OnlineBoardSeat,
  type OnlineChatMessage,
  type OnlinePlayerPublic,
  type OnlineRoomSnapshot,
  type OnlineRoomStatus,
  type OnlineRoomSummary,
  type OnlineSeatPreference,
  type OnlineTimeControlId,
  sanitizeChatText,
  sanitizePlayerName,
} from './onlineBoardProtocol.ts';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_SPECTATORS_PER_ROOM = 12;
const MAX_CHAT_HISTORY = 40;
const WAITING_ROOM_TTL_MS = 20 * 60_000;
const FINISHED_ROOM_TTL_MS = 15 * 60_000;
const DISCONNECTED_PLAYING_TTL_MS = 24 * 60 * 60_000;

interface InternalSeatSlot {
  token: string | null;
  name: string;
  connected: boolean;
  disconnectedAt: number | null;
  left: boolean;
  suspended?: boolean;
}

interface InternalSpectator {
  token: string;
  name: string;
  connected: boolean;
}

interface InternalRoom {
  roomCode: string;
  gameType: OnlineBoardGameType;
  status: OnlineRoomStatus;
  isPublic: boolean;
  timeControl: OnlineTimeControlId;
  hostToken: string;
  hostName: string;
  seats: Record<string, InternalSeatSlot | null>;
  spectators: Map<string, InternalSpectator>;
  drawOfferBy: OnlineBoardSeat | null;
  rematchRequests: Set<OnlineBoardSeat>;
  chat: OnlineChatMessage[];
  clocksMs: Record<string, number> | null;
  turnStartedAt: number | null;
  matchNumber: number;
  createdAt: number;
  updatedAt: number;
  chess?: {
    position: ChessPosition;
    moveHistory: ChessMove[];
    lastMove: ChessMove | null;
    positionKeys: string[];
    result: ChessGameResult;
  };
  xiangqi?: {
    board: XiangqiBoard;
    sideToMove: XiangqiSide;
    moveHistory: XiangqiMove[];
    lastMove: XiangqiMove | null;
    pliesWithoutCapture: number;
    result: XiangqiGameResult;
  };
}

export interface RoomActionOk {
  ok: true;
  roomCode: string;
  affectedTokens: string[];
  broadcastLobby: boolean;
  extraAffectedRooms?: Array<{ roomCode: string; affectedTokens: string[] }>;
}

export interface RoomActionErr {
  ok: false;
  code: string;
  message: string;
  targetGameType?: OnlineBoardGameType;
}

export type RoomActionResult = RoomActionOk | RoomActionErr;

export interface PersistedOnlineRoom {
  roomCode: string;
  gameType: OnlineBoardGameType;
  status: OnlineRoomStatus;
  isPublic: boolean;
  timeControl: OnlineTimeControlId;
  hostToken: string;
  hostName: string;
  seats: Record<string, InternalSeatSlot | null>;
  drawOfferBy: OnlineBoardSeat | null;
  rematchRequests: OnlineBoardSeat[];
  chat: OnlineChatMessage[];
  clocksMs: Record<string, number> | null;
  turnStartedAt: number | null;
  matchNumber: number;
  createdAt: number;
  updatedAt: number;
  chess?: InternalRoom['chess'];
  xiangqi?: InternalRoom['xiangqi'];
}

export interface OnlineBoardRoomManagerOptions {
  now?: () => number;
  random?: () => number;
  roomCodeLength?: number;
}

export class OnlineBoardRoomManager {
  private rooms = new Map<string, InternalRoom>();
  private tokenToRoom = new Map<string, string>();
  private nowFn: () => number;
  private randomFn: () => number;
  private roomCodeLength: number;
  private chatSeq = 0;

  constructor(options: OnlineBoardRoomManagerOptions = {}) {
    this.nowFn = options.now ?? (() => Date.now());
    this.randomFn = options.random ?? (() => Math.random());
    this.roomCodeLength = options.roomCodeLength ?? 6;
  }

  private generateUniqueRoomCode(): string {
    for (let attempt = 0; attempt < 32; attempt++) {
      let code = '';
      for (let i = 0; i < this.roomCodeLength; i++) {
        const idx = Math.floor(this.randomFn() * ROOM_CODE_ALPHABET.length) % ROOM_CODE_ALPHABET.length;
        code += ROOM_CODE_ALPHABET[idx];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    return `R${Date.now().toString(36).toUpperCase().slice(-5)}`;
  }

  private createInitialGamePayload(
    gameType: OnlineBoardGameType
  ): Pick<InternalRoom, 'chess' | 'xiangqi'> {
    if (gameType === 'chess') {
      const initPos = createInitialPosition();
      return {
        chess: {
          position: initPos,
          moveHistory: [],
          lastMove: null,
          positionKeys: [getPositionRepetitionKey(initPos)],
          result: { status: 'ongoing', reason: null, winner: null },
        },
      };
    }
    return {
      xiangqi: {
        board: createInitialBoard(),
        sideToMove: 'red',
        moveHistory: [],
        lastMove: null,
        pliesWithoutCapture: 0,
        result: { status: 'ongoing', reason: null, winner: null },
      },
    };
  }

  private createInitialClocks(
    gameType: OnlineBoardGameType,
    timeControl: OnlineTimeControlId
  ): Record<string, number> | null {
    const cfg = getTimeControlConfig(timeControl);
    if (cfg.initialMs <= 0) return null;
    const [firstSeat, secondSeat] = getSeatsForGame(gameType);
    return {
      [firstSeat]: cfg.initialMs,
      [secondSeat]: cfg.initialMs,
    };
  }

  private collectRoomTokens(room: InternalRoom): string[] {
    const tokens: string[] = [];
    for (const slot of Object.values(room.seats)) {
      if (slot?.token) {
        tokens.push(slot.token);
      }
    }
    for (const spec of room.spectators.keys()) {
      tokens.push(spec);
    }
    return tokens;
  }

  private getPlayerSeat(room: InternalRoom, token: string): OnlineBoardSeat | null {
    const [firstSeat, secondSeat] = getSeatsForGame(room.gameType);
    if (room.seats[firstSeat]?.token === token) return firstSeat;
    if (room.seats[secondSeat]?.token === token) return secondSeat;
    return null;
  }

  private resolveCurrentTurnSeat(room: InternalRoom): OnlineBoardSeat {
    if (room.gameType === 'chess' && room.chess) {
      return room.chess.position.sideToMove;
    }
    return room.xiangqi?.sideToMove ?? 'red';
  }

  private getSnapshotClocks(room: InternalRoom, now: number): Record<string, number> | null {
    if (!room.clocksMs) return null;
    const copy: Record<string, number> = { ...room.clocksMs };
    if (room.status === 'playing' && room.turnStartedAt !== null) {
      const activeSeat = this.resolveCurrentTurnSeat(room);
      const elapsed = Math.max(0, now - room.turnStartedAt);
      copy[activeSeat] = Math.max(0, (copy[activeSeat] ?? 0) - elapsed);
    }
    return copy;
  }

  private buildPublicPlayer(
    seat: OnlineBoardSeat,
    slot: InternalSeatSlot | null
  ): OnlinePlayerPublic | null {
    if (!slot) return null;
    return {
      seat,
      name: slot.name,
      connected: slot.connected,
      disconnectedAt: slot.disconnectedAt,
      left: slot.left,
    };
  }

  private isRoomEmptyOfActiveTokens(room: InternalRoom): boolean {
    const hasSeatToken = Object.values(room.seats).some((slot) => Boolean(slot?.token));
    return !hasSeatToken && room.spectators.size === 0;
  }

  getPlayerRoomCode(token: string): string | null {
    return this.tokenToRoom.get(token) ?? null;
  }

  isPlayerSuspended(token: string): boolean {
    const roomCode = this.tokenToRoom.get(token);
    if (!roomCode) return false;
    const room = this.rooms.get(roomCode);
    if (!room) return false;
    const seat = this.getPlayerSeat(room, token);
    if (!seat) return false;
    return Boolean(room.seats[seat]?.suspended);
  }

  getRoomTokens(roomCode: string): string[] {
    const room = this.rooms.get(normalizeRoomCode(roomCode));
    if (!room) return [];
    return this.collectRoomTokens(room);
  }

  getSnapshotForToken(roomCode: string, token: string): OnlineRoomSnapshot | null {
    const room = this.rooms.get(normalizeRoomCode(roomCode));
    if (!room) return null;
    const now = this.nowFn();
    const [firstSeat, secondSeat] = getSeatsForGame(room.gameType);
    const playerSeat = this.getPlayerSeat(room, token);
    const yourSeat: OnlineBoardSeat | 'spectator' | null = playerSeat
      ? playerSeat
      : room.spectators.has(token)
      ? 'spectator'
      : null;

    return {
      roomCode: room.roomCode,
      gameType: room.gameType,
      status: room.status,
      isPublic: room.isPublic,
      timeControl: room.timeControl,
      yourSeat,
      players: {
        [firstSeat]: this.buildPublicPlayer(firstSeat, room.seats[firstSeat]),
        [secondSeat]: this.buildPublicPlayer(secondSeat, room.seats[secondSeat]),
      },
      spectatorCount: room.spectators.size,
      drawOfferBy: room.drawOfferBy,
      rematchRequests: Array.from(room.rematchRequests),
      chat: [...room.chat],
      clocksMs: this.getSnapshotClocks(room, now),
      turnStartedAt: room.turnStartedAt,
      matchNumber: room.matchNumber,
      serverNow: now,
      chess: room.chess
        ? {
            position: room.chess.position,
            moveHistory: [...room.chess.moveHistory],
            lastMove: room.chess.lastMove,
            positionKeys: [...room.chess.positionKeys],
            result: { ...room.chess.result },
          }
        : undefined,
      xiangqi: room.xiangqi
        ? {
            board: room.xiangqi.board,
            sideToMove: room.xiangqi.sideToMove,
            moveHistory: [...room.xiangqi.moveHistory],
            lastMove: room.xiangqi.lastMove,
            pliesWithoutCapture: room.xiangqi.pliesWithoutCapture,
            result: { ...room.xiangqi.result },
          }
        : undefined,
    };
  }

  exportRelayRoomState(roomCode: string): {
    roomCode: string;
    hostToken: string;
    seatTokens: Record<string, string | null>;
    spectatorTokens: string[];
    snapshot: OnlineRoomSnapshot;
    lobbySummary: OnlineRoomSummary | null;
    heartbeatAt: number;
  } | null {
    const room = this.rooms.get(normalizeRoomCode(roomCode));
    if (!room) return null;
    const snapshot = this.getSnapshotForToken(room.roomCode, room.hostToken);
    if (!snapshot) return null;

    const [firstSeat, secondSeat] = getSeatsForGame(room.gameType);
    const p1 = room.seats[firstSeat];
    const p2 = room.seats[secondSeat];
    const seatTokens: Record<string, string | null> = {
      [firstSeat]: p1?.token ?? null,
      [secondSeat]: p2?.token ?? null,
    };

    const playerCount = (p1 && !p1.left ? 1 : 0) + (p2 && !p2.left ? 1 : 0);
    const openSeat: OnlineBoardSeat | null = !p1 ? firstSeat : !p2 ? secondSeat : null;
    const lobbySummary: OnlineRoomSummary | null =
      room.isPublic && room.status !== 'finished' && playerCount > 0
        ? {
            roomCode: room.roomCode,
            gameType: room.gameType,
            hostName: room.hostName,
            status: room.status,
            isPublic: room.isPublic,
            timeControl: room.timeControl,
            playerCount,
            spectatorCount: room.spectators.size,
            openSeat,
            createdAt: room.createdAt,
          }
        : null;

    return {
      roomCode: room.roomCode,
      hostToken: room.hostToken,
      seatTokens,
      spectatorTokens: Array.from(room.spectators.keys()),
      snapshot,
      lobbySummary,
      heartbeatAt: this.nowFn(),
    };
  }

  listPublicRooms(gameType?: OnlineBoardGameType): OnlineRoomSummary[] {
    const items: OnlineRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic) continue;
      if (room.status === 'finished') continue;
      if (gameType && room.gameType !== gameType) continue;
      const [firstSeat, secondSeat] = getSeatsForGame(room.gameType);
      const p1 = room.seats[firstSeat];
      const p2 = room.seats[secondSeat];
      const playerCount = (p1 && !p1.left ? 1 : 0) + (p2 && !p2.left ? 1 : 0);
      if (playerCount === 0) continue;

      const openSeat: OnlineBoardSeat | null =
        !p1 ? firstSeat : !p2 ? secondSeat : null;

      items.push({
        roomCode: room.roomCode,
        gameType: room.gameType,
        hostName: room.hostName,
        status: room.status,
        isPublic: room.isPublic,
        timeControl: room.timeControl,
        playerCount,
        spectatorCount: room.spectators.size,
        openSeat,
        createdAt: room.createdAt,
      });
    }

    return items.sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'waiting' ? -1 : 1;
      }
      return b.createdAt - a.createdAt;
    });
  }

  updatePlayerName(token: string, rawName: string): { roomCode: string; affectedTokens: string[] } | null {
    const roomCode = this.tokenToRoom.get(token);
    if (!roomCode) return null;
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const name = sanitizePlayerName(rawName);
    const seat = this.getPlayerSeat(room, token);
    if (seat && room.seats[seat]) {
      room.seats[seat]!.name = name;
      if (room.hostToken === token) {
        room.hostName = name;
      }
    } else if (room.spectators.has(token)) {
      room.spectators.get(token)!.name = name;
    }
    return { roomCode, affectedTokens: this.collectRoomTokens(room) };
  }

  createRoom(
    token: string,
    rawPlayerName: string,
    options: {
      gameType: OnlineBoardGameType;
      seatPref?: OnlineSeatPreference;
      isPublic?: boolean;
      timeControl?: OnlineTimeControlId;
    }
  ): RoomActionResult {
    const prevLeave = this.leaveCurrentIfAny(token);
    const now = this.nowFn();
    const playerName = sanitizePlayerName(rawPlayerName);
    const gameType = options.gameType;
    const [firstSeat, secondSeat] = getSeatsForGame(gameType);
    const pref = options.seatPref ?? 'first';
    const chosenSeat: OnlineBoardSeat =
      pref === 'second'
        ? secondSeat
        : pref === 'random'
        ? this.randomFn() < 0.5
          ? firstSeat
          : secondSeat
        : firstSeat;

    const timeControl = getTimeControlConfig(options.timeControl).id;
    const roomCode = this.generateUniqueRoomCode();
    const payload = this.createInitialGamePayload(gameType);

    const room: InternalRoom = {
      roomCode,
      gameType,
      status: 'waiting',
      isPublic: options.isPublic ?? true,
      timeControl,
      hostToken: token,
      hostName: playerName,
      seats: {
        [firstSeat]: null,
        [secondSeat]: null,
      },
      spectators: new Map(),
      drawOfferBy: null,
      rematchRequests: new Set(),
      chat: [],
      clocksMs: this.createInitialClocks(gameType, timeControl),
      turnStartedAt: null,
      matchNumber: 1,
      createdAt: now,
      updatedAt: now,
      ...payload,
    };

    room.seats[chosenSeat] = {
      token,
      name: playerName,
      connected: true,
      disconnectedAt: null,
      left: false,
    };

    this.rooms.set(roomCode, room);
    this.tokenToRoom.set(token, roomCode);

    return {
      ok: true,
      roomCode,
      affectedTokens: [token],
      broadcastLobby: true,
      extraAffectedRooms: prevLeave ? [prevLeave] : undefined,
    };
  }

  joinRoom(
    token: string,
    rawRoomCode: string,
    rawPlayerName: string,
    options: { asSpectator?: boolean; expectedGameType?: OnlineBoardGameType } = {}
  ): RoomActionResult {
    const roomCode = extractRoomCodeFromInput(rawRoomCode);
    if (!roomCode) {
      return { ok: false, code: 'INVALID_CODE', message: 'Mã phòng không hợp lệ.' };
    }
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: `Không tìm thấy phòng #${roomCode}.` };
    }
    if (options.expectedGameType && room.gameType !== options.expectedGameType) {
      const targetLabel = room.gameType === 'chess' ? 'Cờ Vua' : 'Cờ Tướng';
      return {
        ok: false,
        code: 'GAME_MISMATCH',
        message: `Phòng #${roomCode} là phòng ${targetLabel}. Bạn có thể chuyển sang bàn ${targetLabel} để vào ngay.`,
        targetGameType: room.gameType,
      };
    }

    const now = this.nowFn();
    const playerName = sanitizePlayerName(rawPlayerName);

    // Reconnect if already seated in this exact room
    const existingSeat = this.getPlayerSeat(room, token);
    if (existingSeat) {
      const slot = room.seats[existingSeat]!;
      slot.name = playerName;
      slot.connected = true;
      slot.disconnectedAt = null;
      slot.left = false;
      slot.suspended = false;
      this.tokenToRoom.set(token, roomCode);
      room.updatedAt = now;
      return {
        ok: true,
        roomCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: true,
      };
    }

    // Reconnect if already spectating this exact room
    if (room.spectators.has(token)) {
      const spec = room.spectators.get(token)!;
      spec.name = playerName;
      spec.connected = true;
      this.tokenToRoom.set(token, roomCode);
      room.updatedAt = now;
      return {
        ok: true,
        roomCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: false,
      };
    }

    const [firstSeat, secondSeat] = getSeatsForGame(room.gameType);
    const openSeat: OnlineBoardSeat | null =
      !room.seats[firstSeat] ? firstSeat : !room.seats[secondSeat] ? secondSeat : null;

    if (!openSeat || options.asSpectator) {
      if (!options.asSpectator && !openSeat) {
        return {
          ok: false,
          code: 'ROOM_FULL',
          message: `Phòng ${roomCode} đã đủ 2 kỳ thủ. Bạn có thể chọn "Xem Đấu" để theo dõi.`,
        };
      }
      if (room.spectators.size >= MAX_SPECTATORS_PER_ROOM) {
        return {
          ok: false,
          code: 'SPECTATORS_FULL',
          message: `Phòng ${roomCode} đã đạt giới hạn khán giả.`,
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
        extraAffectedRooms: prevLeave ? [prevLeave] : undefined,
      };
    }

    if (room.status === 'finished') {
      return {
        ok: false,
        code: 'MATCH_FINISHED',
        message: `Ván đấu tại phòng ${roomCode} đã kết thúc.`,
      };
    }

    const prevLeave = this.leaveCurrentIfAny(token);
    room.seats[openSeat] = {
      token,
      name: playerName,
      connected: true,
      disconnectedAt: null,
      left: false,
    };
    this.tokenToRoom.set(token, roomCode);
    room.status = 'playing';
    room.turnStartedAt = room.clocksMs ? now : null;
    room.updatedAt = now;

    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: true,
      extraAffectedRooms: prevLeave ? [prevLeave] : undefined,
    };
  }

  quickMatch(
    token: string,
    gameType: OnlineBoardGameType,
    rawPlayerName: string,
    timeControl: OnlineTimeControlId = 'untimed'
  ): RoomActionResult {
    const candidates = this.listPublicRooms(gameType).filter((summary) => {
      if (summary.status !== 'waiting' || !summary.openSeat) return false;
      const room = this.rooms.get(summary.roomCode);
      if (!room) return false;
      return this.getPlayerSeat(room, token) === null;
    });

    const preferred =
      candidates.find((c) => c.timeControl === timeControl) ?? candidates[0];

    if (preferred) {
      return this.joinRoom(token, preferred.roomCode, rawPlayerName, {
        expectedGameType: gameType,
      });
    }

    return this.createRoom(token, rawPlayerName, {
      gameType,
      seatPref: 'random',
      isPublic: true,
      timeControl,
    });
  }

  private leaveCurrentIfAny(
    token: string
  ): { roomCode: string; affectedTokens: string[] } | null {
    const currentCode = this.tokenToRoom.get(token);
    if (!currentCode) return null;
    const res = this.leaveRoom(token, currentCode);
    if (!res.ok) return null;
    return {
      roomCode: res.roomCode,
      affectedTokens: res.affectedTokens,
    };
  }

  leaveRoom(
    token: string,
    rawRoomCode?: string,
    options?: { keepSeat?: boolean }
  ): RoomActionResult {
    const resolvedCode = normalizeRoomCode(rawRoomCode ?? this.tokenToRoom.get(token) ?? '');
    if (!resolvedCode) {
      return { ok: false, code: 'NOT_IN_ROOM', message: 'Bạn không ở trong phòng nào.' };
    }
    const room = this.rooms.get(resolvedCode);
    const keepSeat = Boolean(options?.keepSeat);

    if (!room) {
      this.tokenToRoom.delete(token);
      return {
        ok: true,
        roomCode: resolvedCode,
        affectedTokens: [],
        broadcastLobby: false,
      };
    }

    const now = this.nowFn();
    room.updatedAt = now;

    if (room.spectators.has(token)) {
      this.tokenToRoom.delete(token);
      room.spectators.delete(token);
      if (this.isRoomEmptyOfActiveTokens(room)) {
        this.rooms.delete(resolvedCode);
      }
      return {
        ok: true,
        roomCode: resolvedCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: true,
      };
    }

    const seat = this.getPlayerSeat(room, token);
    if (!seat || !room.seats[seat]) {
      this.tokenToRoom.delete(token);
      return {
        ok: true,
        roomCode: resolvedCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: false,
      };
    }

    // Soft-leave during an active match preserves the player's seat so they can return and continue
    if (keepSeat && room.status === 'playing') {
      const slot = room.seats[seat]!;
      slot.connected = false;
      slot.disconnectedAt = now;
      slot.left = false;
      slot.suspended = true;
      this.tokenToRoom.set(token, resolvedCode);
      return {
        ok: true,
        roomCode: resolvedCode,
        affectedTokens: this.collectRoomTokens(room).filter((t) => t !== token),
        broadcastLobby: true,
      };
    }

    this.tokenToRoom.delete(token);

    if (room.status === 'waiting') {
      room.seats[seat] = null;
      if (this.isRoomEmptyOfActiveTokens(room)) {
        this.rooms.delete(resolvedCode);
      }
      return {
        ok: true,
        roomCode: resolvedCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: true,
      };
    }

    // If game is actively playing, explicit non-preserved leave forfeits to opponent
    if (room.status === 'playing') {
      this.applyForfeitWin(room, seat, 'resign', now);
    }

    const slot = room.seats[seat]!;
    slot.token = null;
    slot.connected = false;
    slot.left = true;
    room.rematchRequests.delete(seat);

    if (this.isRoomEmptyOfActiveTokens(room)) {
      this.rooms.delete(resolvedCode);
      return {
        ok: true,
        roomCode: resolvedCode,
        affectedTokens: [],
        broadcastLobby: true,
      };
    }

    return {
      ok: true,
      roomCode: resolvedCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: true,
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

    const seat = this.getPlayerSeat(room, token);
    if (seat && room.seats[seat]) {
      const slot = room.seats[seat]!;
      slot.connected = connected;
      slot.disconnectedAt = connected ? null : now;
      room.updatedAt = now;
      return { roomCode, affectedTokens: this.collectRoomTokens(room) };
    }

    const spec = room.spectators.get(token);
    if (spec) {
      spec.connected = connected;
      room.updatedAt = now;
      return { roomCode, affectedTokens: this.collectRoomTokens(room) };
    }

    return null;
  }

  private applyForfeitWin(
    room: InternalRoom,
    loserSeat: OnlineBoardSeat,
    reason: 'resign' | 'timeout',
    now: number
  ): void {
    room.status = 'finished';
    room.drawOfferBy = null;
    room.turnStartedAt = null;
    room.updatedAt = now;

    if (room.gameType === 'chess' && room.chess) {
      const winner = getOppositeChessSide(loserSeat as ChessSide);
      room.chess.result = {
        status: winner === 'white' ? 'white_win' : 'black_win',
        reason,
        winner,
      };
    } else if (room.gameType === 'xiangqi' && room.xiangqi) {
      const winner = getOppositeXiangqiSide(loserSeat as XiangqiSide);
      room.xiangqi.result = {
        status: winner === 'red' ? 'red_win' : 'black_win',
        reason,
        winner,
      };
    }
  }

  submitMove(
    token: string,
    rawRoomCode: string,
    from: ChessBoardCoord | XiangqiBoardCoord,
    to: ChessBoardCoord | XiangqiBoardCoord,
    promotion?: ChessPromotionType
  ): RoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không còn tồn tại.' };
    }
    if (room.status !== 'playing') {
      return {
        ok: false,
        code: 'MATCH_NOT_ACTIVE',
        message:
          room.status === 'waiting'
            ? 'Đang chờ đối thủ vào phòng trước khi đi quân.'
            : 'Ván đấu đã kết thúc.',
      };
    }

    const playerSeat = this.getPlayerSeat(room, token);
    if (!playerSeat) {
      return { ok: false, code: 'NOT_A_PLAYER', message: 'Khán giả không thể đi quân.' };
    }

    const activeSeat = this.resolveCurrentTurnSeat(room);
    if (playerSeat !== activeSeat) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa đến lượt đi của bạn.' };
    }

    const now = this.nowFn();
    const tcCfg = getTimeControlConfig(room.timeControl);

    if (room.clocksMs && room.turnStartedAt !== null) {
      const elapsed = Math.max(0, now - room.turnStartedAt);
      const remaining = (room.clocksMs[activeSeat] ?? 0) - elapsed;
      if (remaining <= 0) {
        room.clocksMs[activeSeat] = 0;
        this.applyForfeitWin(room, activeSeat, 'timeout', now);
        return {
          ok: true,
          roomCode,
          affectedTokens: this.collectRoomTokens(room),
          broadcastLobby: true,
        };
      }
      room.clocksMs[activeSeat] = remaining;
    }

    if (room.gameType === 'chess' && room.chess) {
      const executed = executeChessMove(room.chess.position, from, to, promotion);
      if (!executed) {
        return { ok: false, code: 'ILLEGAL_MOVE', message: 'Nước đi Cờ Vua không hợp lệ.' };
      }

      const nextKey = getPositionRepetitionKey(executed.nextPosition);
      room.chess.position = executed.nextPosition;
      room.chess.lastMove = executed.move;
      room.chess.moveHistory.push(executed.move);
      room.chess.positionKeys.push(nextKey);
      room.chess.result = evaluateChessResult(executed.nextPosition, room.chess.positionKeys);

      if (room.clocksMs) {
        room.clocksMs[activeSeat] = (room.clocksMs[activeSeat] ?? 0) + tcCfg.incrementMs;
      }

      room.drawOfferBy = null;
      room.updatedAt = now;

      if (room.chess.result.status !== 'ongoing') {
        room.status = 'finished';
        room.turnStartedAt = null;
      } else {
        room.turnStartedAt = room.clocksMs ? now : null;
      }

      return {
        ok: true,
        roomCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: room.status === 'finished',
      };
    }

    if (room.gameType === 'xiangqi' && room.xiangqi) {
      const executed = executeXiangqiMove(room.xiangqi.board, from, to);
      if (!executed) {
        return { ok: false, code: 'ILLEGAL_MOVE', message: 'Nước đi Cờ Tướng không hợp lệ.' };
      }

      const nextPlies = executed.move.captured ? 0 : room.xiangqi.pliesWithoutCapture + 1;
      const nextSide = getOppositeXiangqiSide(executed.move.piece.side);
      const nextResult = evaluateXiangqiResult(executed.nextBoard, nextSide, nextPlies);

      room.xiangqi.board = executed.nextBoard;
      room.xiangqi.sideToMove = nextSide;
      room.xiangqi.lastMove = executed.move;
      room.xiangqi.moveHistory.push(executed.move);
      room.xiangqi.pliesWithoutCapture = nextPlies;
      room.xiangqi.result = nextResult;

      if (room.clocksMs) {
        room.clocksMs[activeSeat] = (room.clocksMs[activeSeat] ?? 0) + tcCfg.incrementMs;
      }

      room.drawOfferBy = null;
      room.updatedAt = now;

      if (nextResult.status !== 'ongoing') {
        room.status = 'finished';
        room.turnStartedAt = null;
      } else {
        room.turnStartedAt = room.clocksMs ? now : null;
      }

      return {
        ok: true,
        roomCode,
        affectedTokens: this.collectRoomTokens(room),
        broadcastLobby: room.status === 'finished',
      };
    }

    return { ok: false, code: 'INVALID_ROOM', message: 'Trạng thái phòng không hợp lệ.' };
  }

  resign(token: string, rawRoomCode: string): RoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không còn tồn tại.' };
    }
    if (room.status !== 'playing') {
      return { ok: false, code: 'MATCH_NOT_ACTIVE', message: 'Ván đấu chưa bắt đầu hoặc đã kết thúc.' };
    }
    const seat = this.getPlayerSeat(room, token);
    if (!seat) {
      return { ok: false, code: 'NOT_A_PLAYER', message: 'Chỉ kỳ thủ mới có thể xin thua.' };
    }
    this.applyForfeitWin(room, seat, 'resign', this.nowFn());
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: true,
    };
  }

  offerDraw(token: string, rawRoomCode: string): RoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không còn tồn tại.' };
    }
    if (room.status !== 'playing') {
      return { ok: false, code: 'MATCH_NOT_ACTIVE', message: 'Chỉ có thể cầu hòa khi đang thi đấu.' };
    }
    const seat = this.getPlayerSeat(room, token);
    if (!seat) {
      return { ok: false, code: 'NOT_A_PLAYER', message: 'Chỉ kỳ thủ mới có thể cầu hòa.' };
    }

    const now = this.nowFn();
    if (room.drawOfferBy && room.drawOfferBy !== seat) {
      return this.respondDraw(token, roomCode, true);
    }

    room.drawOfferBy = seat;
    room.updatedAt = now;
    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: false,
    };
  }

  respondDraw(token: string, rawRoomCode: string, accept: boolean): RoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không còn tồn tại.' };
    }
    if (room.status !== 'playing' || !room.drawOfferBy) {
      return { ok: false, code: 'NO_DRAW_OFFER', message: 'Không có lời đề nghị hòa nào đang chờ.' };
    }
    const seat = this.getPlayerSeat(room, token);
    if (!seat || seat === room.drawOfferBy) {
      return { ok: false, code: 'INVALID_RESPONDER', message: 'Chờ đối thủ phản hồi đề nghị hòa.' };
    }

    const now = this.nowFn();
    room.drawOfferBy = null;
    room.updatedAt = now;

    if (accept) {
      room.status = 'finished';
      room.turnStartedAt = null;
      if (room.gameType === 'chess' && room.chess) {
        room.chess.result = { status: 'draw', reason: 'agreement', winner: null };
      } else if (room.gameType === 'xiangqi' && room.xiangqi) {
        room.xiangqi.result = { status: 'draw', reason: 'agreement', winner: null };
      }
    }

    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: accept,
    };
  }

  requestRematch(token: string, rawRoomCode: string): RoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không còn tồn tại.' };
    }
    if (room.status !== 'finished') {
      return { ok: false, code: 'MATCH_NOT_FINISHED', message: 'Chỉ có thể đấu lại sau khi kết thúc ván.' };
    }

    const seat = this.getPlayerSeat(room, token);
    if (!seat) {
      return { ok: false, code: 'NOT_A_PLAYER', message: 'Chỉ kỳ thủ mới có thể yêu cầu đấu lại.' };
    }

    const [firstSeat, secondSeat] = getSeatsForGame(room.gameType);
    const firstSlot = room.seats[firstSeat];
    const secondSlot = room.seats[secondSeat];
    if (!firstSlot || !secondSlot || firstSlot.left || secondSlot.left || !firstSlot.token || !secondSlot.token) {
      return {
        ok: false,
        code: 'OPPONENT_LEFT',
        message: 'Đối thủ đã rời phòng — hãy tạo phòng mới để tiếp tục.',
      };
    }

    const now = this.nowFn();
    room.rematchRequests.add(seat);
    room.updatedAt = now;

    if (room.rematchRequests.has(firstSeat) && room.rematchRequests.has(secondSeat)) {
      // Swap seats for fairness on rematch
      room.seats[firstSeat] = { ...secondSlot, left: false };
      room.seats[secondSeat] = { ...firstSlot, left: false };
      room.rematchRequests.clear();
      room.drawOfferBy = null;
      room.status = 'playing';
      room.matchNumber += 1;
      room.clocksMs = this.createInitialClocks(room.gameType, room.timeControl);
      room.turnStartedAt = room.clocksMs ? now : null;

      const fresh = this.createInitialGamePayload(room.gameType);
      room.chess = fresh.chess;
      room.xiangqi = fresh.xiangqi;
    }

    return {
      ok: true,
      roomCode,
      affectedTokens: this.collectRoomTokens(room),
      broadcastLobby: room.status === 'playing',
    };
  }

  sendChat(token: string, rawRoomCode: string, rawText: string): RoomActionResult {
    const roomCode = normalizeRoomCode(rawRoomCode);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, code: 'ROOM_NOT_FOUND', message: 'Phòng không còn tồn tại.' };
    }
    const text = sanitizeChatText(rawText);
    if (!text) {
      return { ok: false, code: 'EMPTY_CHAT', message: 'Tin nhắn trống.' };
    }

    const seat = this.getPlayerSeat(room, token);
    let senderName = 'Khán giả';
    let senderSeat: OnlineBoardSeat | 'spectator' = 'spectator';

    if (seat && room.seats[seat]) {
      senderName = room.seats[seat]!.name;
      senderSeat = seat;
    } else if (room.spectators.has(token)) {
      senderName = room.spectators.get(token)!.name;
    } else {
      return { ok: false, code: 'NOT_IN_ROOM', message: 'Bạn không thuộc phòng này.' };
    }

    const now = this.nowFn();
    this.chatSeq += 1;
    room.chat.push({
      id: `msg-${now}-${this.chatSeq}`,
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
    };
  }

  tickTimeouts(): Array<{ roomCode: string; affectedTokens: string[] }> {
    const now = this.nowFn();
    const timedOut: Array<{ roomCode: string; affectedTokens: string[] }> = [];
    for (const room of this.rooms.values()) {
      if (room.status !== 'playing' || !room.clocksMs || room.turnStartedAt === null) {
        continue;
      }
      const activeSeat = this.resolveCurrentTurnSeat(room);
      const elapsed = Math.max(0, now - room.turnStartedAt);
      const remaining = (room.clocksMs[activeSeat] ?? 0) - elapsed;
      if (remaining <= 0) {
        room.clocksMs[activeSeat] = 0;
        this.applyForfeitWin(room, activeSeat, 'timeout', now);
        timedOut.push({
          roomCode: room.roomCode,
          affectedTokens: this.collectRoomTokens(room),
        });
      }
    }
    return timedOut;
  }

  pruneExpiredRooms(): boolean {
    const now = this.nowFn();
    let changed = false;

    for (const [roomCode, room] of this.rooms.entries()) {
      const idleMs = now - room.updatedAt;
      let shouldDelete = false;

      if (this.isRoomEmptyOfActiveTokens(room)) {
        shouldDelete = true;
      } else if (room.status === 'waiting' && idleMs > WAITING_ROOM_TTL_MS) {
        shouldDelete = true;
      } else if (room.status === 'finished' && idleMs > FINISHED_ROOM_TTL_MS) {
        shouldDelete = true;
      } else if (room.status === 'playing') {
        const allPlayersDisconnected = Object.values(room.seats).every(
          (slot) => !slot || !slot.connected
        );
        if (allPlayersDisconnected && idleMs > DISCONNECTED_PLAYING_TTL_MS) {
          shouldDelete = true;
        }
      }

      if (shouldDelete) {
        for (const t of this.collectRoomTokens(room)) {
          if (this.tokenToRoom.get(t) === roomCode) {
            this.tokenToRoom.delete(t);
          }
        }
        this.rooms.delete(roomCode);
        changed = true;
      }
    }

    return changed;
  }

  private serializeRoom(room: InternalRoom): PersistedOnlineRoom {
    const clonedSeats: Record<string, InternalSeatSlot | null> = {};
    for (const [seat, slot] of Object.entries(room.seats)) {
      clonedSeats[seat] = slot ? { ...slot } : null;
    }
    return {
      roomCode: room.roomCode,
      gameType: room.gameType,
      status: room.status,
      isPublic: room.isPublic,
      timeControl: room.timeControl,
      hostToken: room.hostToken,
      hostName: room.hostName,
      seats: clonedSeats,
      drawOfferBy: room.drawOfferBy,
      rematchRequests: Array.from(room.rematchRequests),
      chat: [...room.chat],
      clocksMs: room.clocksMs ? { ...room.clocksMs } : null,
      turnStartedAt: room.turnStartedAt,
      matchNumber: room.matchNumber,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
      chess: room.chess ? structuredClone(room.chess) : undefined,
      xiangqi: room.xiangqi ? structuredClone(room.xiangqi) : undefined,
    };
  }

  exportSingleRoomState(rawRoomCode: string): PersistedOnlineRoom | null {
    const room = this.rooms.get(normalizeRoomCode(rawRoomCode));
    if (!room) return null;
    return this.serializeRoom(room);
  }

  exportPersistedState(): PersistedOnlineRoom[] {
    const list: PersistedOnlineRoom[] = [];
    for (const room of this.rooms.values()) {
      if (this.isRoomEmptyOfActiveTokens(room)) continue;
      if (room.status === 'finished') continue;
      list.push(this.serializeRoom(room));
    }
    return list;
  }

  importPersistedState(
    items: readonly PersistedOnlineRoom[],
    options: { markDisconnectedOnBoot?: boolean } = {}
  ): number {
    if (!Array.isArray(items)) return 0;
    const now = this.nowFn();
    const markDisconnected = options.markDisconnectedOnBoot !== false;
    let imported = 0;

    for (const item of items) {
      if (
        !item ||
        typeof item.roomCode !== 'string' ||
        (item.gameType !== 'chess' && item.gameType !== 'xiangqi')
      ) {
        continue;
      }
      const code = normalizeRoomCode(item.roomCode);
      if (!code) continue;

      const seats: Record<string, InternalSeatSlot | null> = {};
      for (const seat of getSeatsForGame(item.gameType)) {
        const rawSlot = item.seats?.[seat];
        if (!rawSlot || typeof rawSlot !== 'object') {
          seats[seat] = null;
          continue;
        }
        seats[seat] = {
          token: typeof rawSlot.token === 'string' && rawSlot.token ? rawSlot.token : null,
          name: sanitizePlayerName(rawSlot.name),
          connected: markDisconnected ? false : Boolean(rawSlot.connected),
          disconnectedAt: markDisconnected
            ? rawSlot.disconnectedAt ?? now
            : rawSlot.disconnectedAt ?? null,
          left: Boolean(rawSlot.left),
          suspended: Boolean(rawSlot.suspended),
        };
      }

      const restoredRoom: InternalRoom = {
        roomCode: code,
        gameType: item.gameType,
        status: item.status === 'playing' || item.status === 'finished' ? item.status : 'waiting',
        isPublic: Boolean(item.isPublic),
        timeControl: getTimeControlConfig(item.timeControl).id,
        hostToken: typeof item.hostToken === 'string' ? item.hostToken : '',
        hostName: sanitizePlayerName(item.hostName),
        seats,
        spectators: new Map(),
        drawOfferBy: item.drawOfferBy ?? null,
        rematchRequests: new Set(Array.isArray(item.rematchRequests) ? item.rematchRequests : []),
        chat: Array.isArray(item.chat) ? [...item.chat].slice(-MAX_CHAT_HISTORY) : [],
        clocksMs: item.clocksMs ? { ...item.clocksMs } : null,
        turnStartedAt: item.clocksMs && item.status === 'playing' ? now : null,
        matchNumber: typeof item.matchNumber === 'number' && item.matchNumber >= 1 ? item.matchNumber : 1,
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : now,
        chess: item.gameType === 'chess' && item.chess ? structuredClone(item.chess) : undefined,
        xiangqi:
          item.gameType === 'xiangqi' && item.xiangqi ? structuredClone(item.xiangqi) : undefined,
      };

      if (this.isRoomEmptyOfActiveTokens(restoredRoom)) continue;
      this.rooms.set(code, restoredRoom);
      for (const t of this.collectRoomTokens(restoredRoom)) {
        this.tokenToRoom.set(t, code);
      }
      imported += 1;
    }

    this.pruneExpiredRooms();
    return imported;
  }
}
