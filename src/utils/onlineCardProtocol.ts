import type {
  PhomMeld,
  PhomPhase,
  PhomRoundResult,
} from './phomEngine.ts';
import type {
  PlayingCard,
  TienLenCombo,
  TienLenRoundResult,
  TienLenVariant,
} from './tienLenEngine.ts';

export const CARD_WS_PATH = '/ws/card-games';

export type OnlineCardGameType = 'tien_len' | 'phom';
export type OnlineCardRoomStatus = 'waiting' | 'playing' | 'finished';

export interface OnlineCardPlayerPublic {
  seatIndex: number;
  name: string;
  isBot: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  left: boolean;
  score: number;
  cardCount: number;
  hasPassed?: boolean;
  discards?: PlayingCard[];
  discardCount?: number;
  eatenCount?: number;
  melds?: PhomMeld[];
  hasLaidMelds?: boolean;
}

export interface OnlineCardChatMessage {
  id: string;
  senderName: string;
  senderSeat: number | 'spectator';
  text: string;
  createdAt: number;
}

export interface OnlineCardRoomSummary {
  roomCode: string;
  gameType: OnlineCardGameType;
  variant?: TienLenVariant;
  hostName: string;
  status: OnlineCardRoomStatus;
  isPublic: boolean;
  maxPlayers: number;
  playerCount: number;
  botCount: number;
  spectatorCount: number;
  hasOpenSeat: boolean;
  createdAt: number;
}

export interface OnlineCardTienLenPublicState {
  variant: TienLenVariant;
  activeSeat: number;
  tableCombo: TienLenCombo | null;
  lastPlayedBy: number | null;
  roundNumber: number;
  firstTurnRequiresLowestCard: boolean;
  lastActionText: string;
  chopFlash: string | null;
  result: TienLenRoundResult | null;
}

export interface OnlineCardPhomPublicState {
  activeSeat: number;
  lastDiscardBy: number | null;
  phase: PhomPhase;
  roundNumber: number;
  deckCount: number;
  lastActionText: string;
  result: PhomRoundResult | null;
  /** Only populated for the requesting player when it's their draw_or_eat turn */
  eatableDiscardCard: PlayingCard | null;
  /** Only populated for the requesting player */
  yourLockedEatCardIds: string[];
}

export interface OnlineCardRoomSnapshot {
  roomCode: string;
  gameType: OnlineCardGameType;
  variant?: TienLenVariant;
  status: OnlineCardRoomStatus;
  isPublic: boolean;
  maxPlayers: number;
  hostSeat: number;
  yourSeat: number | 'spectator' | null;
  /** Strictly private to the requesting player's seat — never exposes opponents' cards */
  yourHand: PlayingCard[];
  /** Revealed hands ONLY when status === 'finished' */
  revealedHands: Record<number, PlayingCard[]> | null;
  players: OnlineCardPlayerPublic[];
  spectatorCount: number;
  matchNumber: number;
  rematchRequests: number[];
  chat: OnlineCardChatMessage[];
  serverNow: number;
  tienLen?: OnlineCardTienLenPublicState;
  phom?: OnlineCardPhomPublicState;
}

export type OnlineCardClientMessage =
  | { type: 'hello'; playerToken: string; playerName: string }
  | { type: 'subscribe_lobby'; gameType?: OnlineCardGameType }
  | {
      type: 'create_room';
      gameType: OnlineCardGameType;
      playerName: string;
      variant?: TienLenVariant;
      maxPlayers?: number;
      isPublic?: boolean;
    }
  | {
      type: 'join_room';
      roomCode: string;
      playerName: string;
      asSpectator?: boolean;
      expectedGameType?: OnlineCardGameType;
    }
  | {
      type: 'quick_match';
      gameType: OnlineCardGameType;
      playerName: string;
      variant?: TienLenVariant;
    }
  | { type: 'leave_room'; roomCode?: string }
  | { type: 'set_variant'; roomCode: string; variant: TienLenVariant }
  | { type: 'add_bot'; roomCode: string }
  | { type: 'remove_bot'; roomCode: string; seatIndex?: number }
  | { type: 'start_match'; roomCode: string }
  | { type: 'tien_len_play'; roomCode: string; cardIds: string[] }
  | { type: 'tien_len_pass'; roomCode: string }
  | { type: 'phom_draw'; roomCode: string }
  | { type: 'phom_eat'; roomCode: string }
  | {
      type: 'phom_send';
      roomCode: string;
      cardId: string;
      targetSeat: number;
      targetMeldIndex: number;
    }
  | { type: 'phom_finish_send'; roomCode: string }
  | { type: 'phom_discard'; roomCode: string; cardId: string }
  | { type: 'request_rematch'; roomCode: string }
  | { type: 'send_chat'; roomCode: string; text: string }
  | { type: 'ping' };

export type OnlineCardServerMessage =
  | {
      type: 'welcome';
      playerToken: string;
      serverNow: number;
      activeRoomCode: string | null;
    }
  | { type: 'lobby_rooms'; rooms: OnlineCardRoomSummary[] }
  | { type: 'room_state'; snapshot: OnlineCardRoomSnapshot }
  | { type: 'room_left'; roomCode: string; reason?: string }
  | {
      type: 'error';
      code: string;
      message: string;
      targetGameType?: OnlineCardGameType;
    }
  | { type: 'pong'; serverNow: number };

export function getCardGameLabel(gameType: OnlineCardGameType): string {
  return gameType === 'tien_len' ? 'Tiến Lên' : 'Phỏm (Tá Lả)';
}

export function buildCardInviteUrl(
  origin: string,
  gameType: OnlineCardGameType,
  roomCode: string
): string {
  const playKey = gameType === 'tien_len' ? 'tienlen' : 'phom';
  const base = origin.replace(/\/+$/, '');
  return `${base}/game?play=${playKey}&room=${encodeURIComponent(roomCode.toUpperCase())}`;
}
