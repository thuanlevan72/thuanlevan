import type {
  BoardCoord as ChessBoardCoord,
  ChessGameResult,
  ChessMove,
  ChessPosition,
  ChessPromotionType,
  ChessSide,
} from './chessEngine.ts';
import type {
  GoBoard,
  GoBoardSize,
  GoCoord,
  GoGameResult,
  GoMove,
  GoSide,
} from './goEngine.ts';
import type {
  BoardCoord as XiangqiBoardCoord,
  XiangqiBoard,
  XiangqiGameResult,
  XiangqiMove,
  XiangqiSide,
} from './xiangqiEngine.ts';

export const BOARD_WS_PATH = '/ws/board-games';
export const DISCONNECT_CLAIM_GRACE_MS = 60_000;

/**
 * Computes a deterministic dual-32-bit FNV-1a hex hash so public MQTT relay payloads
 * never expose raw secret playerTokens.
 */
export function hashRelayPublicId(token: string, salt: string): string {
  const input = `${salt}::${token}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + (i * 31);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `id-${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export type OnlineBoardGameType = 'chess' | 'xiangqi' | 'go';
export type OnlineBoardSeat = ChessSide | XiangqiSide | GoSide;
export type OnlineRoomStatus = 'waiting' | 'playing' | 'finished';
export type OnlineSeatPreference = 'first' | 'second' | 'random';
export type OnlineTimeControlId = 'untimed' | 'blitz_5' | 'rapid_10' | 'rapid_15';

export interface OnlineTimeControlConfig {
  id: OnlineTimeControlId;
  label: string;
  shortLabel: string;
  initialMs: number;
  incrementMs: number;
}

export const ONLINE_TIME_CONTROLS: readonly OnlineTimeControlConfig[] = [
  { id: 'untimed', label: 'Không giới hạn', shortLabel: 'Tự do', initialMs: 0, incrementMs: 0 },
  { id: 'blitz_5', label: 'Cờ Chớp 5p + 3s', shortLabel: '5p+3s', initialMs: 5 * 60_000, incrementMs: 3_000 },
  { id: 'rapid_10', label: 'Cờ Nhanh 10p + 5s', shortLabel: '10p+5s', initialMs: 10 * 60_000, incrementMs: 5_000 },
  { id: 'rapid_15', label: 'Tiêu Chuẩn 15p + 10s', shortLabel: '15p+10s', initialMs: 15 * 60_000, incrementMs: 10_000 },
];

export function getTimeControlConfig(id: OnlineTimeControlId | string | undefined): OnlineTimeControlConfig {
  const found = ONLINE_TIME_CONTROLS.find((item) => item.id === id);
  return found ?? ONLINE_TIME_CONTROLS[0];
}

export interface OnlinePlayerPublic {
  seat: OnlineBoardSeat;
  name: string;
  connected: boolean;
  disconnectedAt: number | null;
  left: boolean;
}

export interface OnlineChatMessage {
  id: string;
  senderName: string;
  senderSeat: OnlineBoardSeat | 'spectator';
  text: string;
  createdAt: number;
}

export interface OnlineRoomSummary {
  roomCode: string;
  gameType: OnlineBoardGameType;
  hostName: string;
  status: OnlineRoomStatus;
  isPublic: boolean;
  timeControl: OnlineTimeControlId;
  boardSize?: GoBoardSize;
  playerCount: number;
  spectatorCount: number;
  openSeat: OnlineBoardSeat | null;
  createdAt: number;
}

export interface OnlineChessRoomStatePayload {
  position: ChessPosition;
  moveHistory: ChessMove[];
  lastMove: ChessMove | null;
  positionKeys: string[];
  result: ChessGameResult;
}

export interface OnlineSeriesScore {
  firstSeatWins: number;
  secondSeatWins: number;
  draws: number;
  yourWins: number;
  opponentWins: number;
}

export interface OnlineXiangqiRoomStatePayload {
  board: XiangqiBoard;
  sideToMove: XiangqiSide;
  moveHistory: XiangqiMove[];
  lastMove: XiangqiMove | null;
  pliesWithoutCapture: number;
  positionKeys?: string[];
  result: XiangqiGameResult;
}

export interface OnlineGoRoomStatePayload {
  boardSize: GoBoardSize;
  board: GoBoard;
  sideToMove: GoSide;
  komi: number;
  capturesByBlack: number;
  capturesByWhite: number;
  consecutivePasses: number;
  previousPositionKey: string | null;
  lastMove: GoMove | null;
  moveHistory: GoMove[];
  result: GoGameResult;
}

export interface OnlineRoomSnapshot {
  roomCode: string;
  gameType: OnlineBoardGameType;
  status: OnlineRoomStatus;
  isPublic: boolean;
  timeControl: OnlineTimeControlId;
  boardSize?: GoBoardSize;
  yourSeat: OnlineBoardSeat | 'spectator' | null;
  players: Record<string, OnlinePlayerPublic | null>;
  spectatorCount: number;
  drawOfferBy: OnlineBoardSeat | null;
  rematchRequests: OnlineBoardSeat[];
  chat: OnlineChatMessage[];
  clocksMs: Record<string, number> | null;
  turnStartedAt: number | null;
  matchNumber: number;
  seriesScore: OnlineSeriesScore;
  serverNow: number;
  chess?: OnlineChessRoomStatePayload;
  xiangqi?: OnlineXiangqiRoomStatePayload;
  go?: OnlineGoRoomStatePayload;
}

export type OnlineClientMessage =
  | {
      type: 'hello';
      playerToken: string;
      playerName: string;
    }
  | {
      type: 'subscribe_lobby';
      gameType?: OnlineBoardGameType;
    }
  | {
      type: 'create_room';
      gameType: OnlineBoardGameType;
      playerName: string;
      seatPref?: OnlineSeatPreference;
      isPublic?: boolean;
      timeControl?: OnlineTimeControlId;
      boardSize?: GoBoardSize;
    }
  | {
      type: 'join_room';
      roomCode: string;
      playerName: string;
      asSpectator?: boolean;
      expectedGameType?: OnlineBoardGameType;
    }
  | {
      type: 'quick_match';
      gameType: OnlineBoardGameType;
      playerName: string;
      timeControl?: OnlineTimeControlId;
    }
  | {
      type: 'leave_room';
      roomCode?: string;
      keepSeat?: boolean;
    }
  | {
      type: 'make_move';
      roomCode: string;
      from: ChessBoardCoord | XiangqiBoardCoord | GoCoord;
      to: ChessBoardCoord | XiangqiBoardCoord | GoCoord;
      promotion?: ChessPromotionType;
    }
  | {
      type: 'pass_turn';
      roomCode: string;
    }
  | {
      type: 'resign';
      roomCode: string;
    }
  | {
      type: 'offer_draw';
      roomCode: string;
    }
  | {
      type: 'respond_draw';
      roomCode: string;
      accept: boolean;
    }
  | {
      type: 'request_rematch';
      roomCode: string;
    }
  | {
      type: 'send_chat';
      roomCode: string;
      text: string;
    }
  | {
      type: 'claim_disconnect_win';
      roomCode: string;
      outcome: 'win' | 'draw';
    }
  | {
      type: 'ping';
    };

export type OnlineServerMessage =
  | {
      type: 'welcome';
      playerToken: string;
      serverNow: number;
      activeRoomCode: string | null;
    }
  | {
      type: 'lobby_rooms';
      rooms: OnlineRoomSummary[];
    }
  | {
      type: 'room_state';
      snapshot: OnlineRoomSnapshot;
    }
  | {
      type: 'room_left';
      roomCode: string;
      reason?: string;
    }
  | {
      type: 'error';
      code: string;
      message: string;
      targetGameType?: OnlineBoardGameType;
    }
  | {
      type: 'pong';
      serverNow: number;
    };

export interface ResumableOnlineMatch {
  roomCode: string;
  gameType: OnlineBoardGameType;
  playerToken: string;
  seat: OnlineBoardSeat;
  moveCount: number;
  timeControl: OnlineTimeControlId;
  opponentName: string | null;
  savedAt: number;
  autoResumeOnReopen: boolean;
}

export function sanitizePlayerName(raw: unknown, fallback = 'Kỳ Thủ'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, 24);
}

export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

/**
 * Extracts a clean room code from either raw text ("#k7m9p2", "K7M9P2")
 * or a pasted invite URL ("https://example.com/game?play=chess&room=K7M9P2").
 */
export function extractRoomCodeFromInput(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const roomParamMatch = trimmed.match(/[?&#]room=([^&#\s]+)/i);
  if (roomParamMatch?.[1]) {
    try {
      return normalizeRoomCode(decodeURIComponent(roomParamMatch[1]));
    } catch {
      return normalizeRoomCode(roomParamMatch[1]);
    }
  }

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('/game')) {
    try {
      const parsed = new URL(trimmed, 'https://localhost');
      const roomParam = parsed.searchParams.get('room');
      if (roomParam) {
        return normalizeRoomCode(roomParam);
      }
    } catch {
      // Fall through to plain normalization
    }
  }

  return normalizeRoomCode(trimmed.replace(/^#/, ''));
}

export function sanitizeChatText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, 180);
}

export function buildOnlineInviteUrl(
  origin: string,
  gameType: OnlineBoardGameType,
  roomCode: string
): string {
  const normalizedCode = normalizeRoomCode(roomCode);
  const base = origin.replace(/\/+$/, '');
  return `${base}/game?play=${gameType}&room=${encodeURIComponent(normalizedCode)}`;
}

export function getGameLabel(gameType: OnlineBoardGameType): string {
  if (gameType === 'chess') return 'Cờ Vua';
  if (gameType === 'go') return 'Cờ Vây';
  return 'Cờ Tướng';
}

export function getSeatsForGame(gameType: OnlineBoardGameType): readonly [OnlineBoardSeat, OnlineBoardSeat] {
  if (gameType === 'chess') return ['white', 'black'];
  if (gameType === 'go') return ['black', 'white'];
  return ['red', 'black'];
}

export function getSeatLabel(gameType: OnlineBoardGameType, seat: OnlineBoardSeat): string {
  if (gameType === 'chess') {
    return seat === 'white' ? 'Quân Trắng' : 'Quân Đen';
  }
  if (gameType === 'go') {
    return seat === 'black' ? 'Quân Đen' : 'Quân Trắng';
  }
  return seat === 'red' ? 'Quân Đỏ' : 'Quân Đen';
}

export function formatClockMs(ms: number): string {
  const safeMs = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(safeMs / 60);
  const secs = safeMs % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
