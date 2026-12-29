export type CardSuit = 0 | 1 | 2 | 3; // 0: ♠ Bích, 1: ♣ Tép/Chuồn, 2: ♦ Rô, 3: ♥ Cơ
export type CardRank = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15; // 11=J, 12=Q, 13=K, 14=A, 15=2

export interface PlayingCard {
  id: string;
  rank: CardRank;
  suit: CardSuit;
}

export type TienLenVariant = 'nam' | 'bac';
export type TienLenGameMode = 'ai' | 'online';
export type TienLenDifficulty = 1 | 2 | 3;

export type TienLenComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'four_of_a_kind'
  | 'consecutive_pairs';

export interface TienLenCombo {
  type: TienLenComboType;
  cards: PlayingCard[];
  topCard: PlayingCard;
  length: number;
  label: string;
}

export interface TienLenScoreRow {
  seatIndex: number;
  name: string;
  remainingCards: number;
  delta: number;
  note: string;
}

export interface TienLenRoundResult {
  winnerSeat: number;
  reason: 'empty_hand' | 'instant_win';
  instantWinLabel?: string;
  penalties: Record<number, number>;
  scores: TienLenScoreRow[];
}

export interface TienLenPlayerState {
  seatIndex: number;
  name: string;
  isBot: boolean;
  hand: PlayingCard[];
  hasPassed: boolean;
  score: number;
}

export interface TienLenGameState {
  variant: TienLenVariant;
  players: TienLenPlayerState[];
  activeSeat: number;
  tableCombo: TienLenCombo | null;
  lastPlayedBy: number | null;
  roundNumber: number;
  firstTurnRequiresLowestCard: boolean;
  lastActionText: string;
  chopFlash: string | null;
  result: TienLenRoundResult | null;
}

export const SUIT_SYMBOLS: readonly string[] = ['♠', '♣', '♦', '♥'];
export const SUIT_NAMES_VI: readonly string[] = ['Bích', 'Tép', 'Rô', 'Cơ'];

export function isRedSuit(suit: CardSuit): boolean {
  return suit === 2 || suit === 3;
}

export function formatRankLabel(rank: CardRank): string {
  switch (rank) {
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    case 14:
      return 'A';
    case 15:
      return '2';
    default:
      return String(rank);
  }
}

export function formatCardShort(card: PlayingCard): string {
  return `${formatRankLabel(card.rank)}${SUIT_SYMBOLS[card.suit]}`;
}

export function cardPower(card: PlayingCard): number {
  return card.rank * 4 + card.suit;
}

export function createStandardDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (let rank = 3; rank <= 15; rank++) {
    for (let suit = 0; suit <= 3; suit++) {
      deck.push({
        id: `${rank}-${suit}`,
        rank: rank as CardRank,
        suit: suit as CardSuit,
      });
    }
  }
  return deck;
}

export function shuffleDeck(
  deck: readonly PlayingCard[],
  rng: () => number = Math.random
): PlayingCard[] {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function sortTienLenHand(cards: readonly PlayingCard[]): PlayingCard[] {
  return [...cards].sort((a, b) => cardPower(a) - cardPower(b));
}

function sameSuitSet(a: readonly PlayingCard[], b: readonly PlayingCard[]): boolean {
  const sa = a.map((c) => c.suit).sort((x, y) => x - y);
  const sb = b.map((c) => c.suit).sort((x, y) => x - y);
  return sa.length === sb.length && sa.every((v, i) => v === sb[i]);
}

function sameColorPair(cards: readonly PlayingCard[]): boolean {
  return cards.length === 2 && isRedSuit(cards[0].suit) === isRedSuit(cards[1].suit);
}

/**
 * Classifies a selected set of cards according to Miền Nam (TLMN) or Miền Bắc (TLMB) rules.
 * Returns null if the cards do not form a valid combo.
 */
export function classifyTienLenCombo(
  rawCards: readonly PlayingCard[],
  variant: TienLenVariant
): TienLenCombo | null {
  if (rawCards.length === 0) return null;
  const cards = sortTienLenHand(rawCards);
  const n = cards.length;
  const topCard = cards[n - 1];

  if (n === 1) {
    return {
      type: 'single',
      cards,
      topCard,
      length: 1,
      label: formatCardShort(topCard),
    };
  }

  const allSameRank = cards.every((c) => c.rank === cards[0].rank);
  if (n === 2 && allSameRank) {
    if (variant === 'bac' && !sameColorPair(cards)) {
      return null; // TLMB requires same color (2 Đỏ or 2 Đen)
    }
    return {
      type: 'pair',
      cards,
      topCard,
      length: 2,
      label: `Đôi ${formatRankLabel(topCard.rank)}`,
    };
  }

  if (n === 3 && allSameRank) {
    return {
      type: 'triple',
      cards,
      topCard,
      length: 3,
      label: `Sám ${formatRankLabel(topCard.rank)}`,
    };
  }

  if (n === 4 && allSameRank) {
    return {
      type: 'four_of_a_kind',
      cards,
      topCard,
      length: 4,
      label: `Tứ Quý ${formatRankLabel(topCard.rank)}`,
    };
  }

  // Straight / Sảnh (len >= 3, no 2)
  if (n >= 3 && cards.every((c) => c.rank !== 15)) {
    let isConsecutive = true;
    for (let i = 1; i < n; i++) {
      if (cards[i].rank !== cards[i - 1].rank + 1) {
        isConsecutive = false;
        break;
      }
    }
    if (isConsecutive) {
      if (variant === 'bac') {
        const firstSuit = cards[0].suit;
        if (!cards.every((c) => c.suit === firstSuit)) {
          return null; // TLMB requires same-suit straight
        }
      }
      return {
        type: 'straight',
        cards,
        topCard,
        length: n,
        label:
          variant === 'bac'
            ? `Sảnh đồng chất ${n} lá (${formatRankLabel(cards[0].rank)}→${formatRankLabel(topCard.rank)})`
            : `Sảnh ${n} lá (${formatRankLabel(cards[0].rank)}→${formatRankLabel(topCard.rank)})`,
      };
    }
  }

  // Consecutive pairs (Đôi thông — Miền Nam only: 3 or 4 pairs, no 2)
  if (variant === 'nam' && n >= 6 && n % 2 === 0) {
    const pairCount = n / 2;
    let validPairs = true;
    for (let i = 0; i < pairCount; i++) {
      const a = cards[i * 2];
      const b = cards[i * 2 + 1];
      if (a.rank !== b.rank || a.rank === 15) {
        validPairs = false;
        break;
      }
      if (i > 0 && a.rank !== cards[(i - 1) * 2].rank + 1) {
        validPairs = false;
        break;
      }
    }
    if (validPairs) {
      return {
        type: 'consecutive_pairs',
        cards,
        topCard,
        length: pairCount,
        label: `${pairCount} Đôi Thông`,
      };
    }
  }

  return null;
}

export function isChopPlay(
  challenger: TienLenCombo,
  tableCombo: TienLenCombo | null,
  variant: TienLenVariant
): boolean {
  if (!tableCombo) return false;
  if (variant === 'nam') {
    if (challenger.type === 'consecutive_pairs' && challenger.length >= 3) {
      if (tableCombo.type === 'single' && tableCombo.topCard.rank === 15) return true;
      if (challenger.length >= 4) {
        if (tableCombo.type === 'pair' && tableCombo.topCard.rank === 15) return true;
        if (tableCombo.type === 'consecutive_pairs' && tableCombo.length === 3) return true;
        if (tableCombo.type === 'four_of_a_kind') return true;
      }
    }
    if (challenger.type === 'four_of_a_kind') {
      if (tableCombo.type === 'single' && tableCombo.topCard.rank === 15) return true;
      if (tableCombo.type === 'pair' && tableCombo.topCard.rank === 15) return true;
      if (tableCombo.type === 'consecutive_pairs' && tableCombo.length === 3) return true;
    }
    return false;
  }
  // Miền Bắc: tứ quý chặt 1 quân 2
  return (
    challenger.type === 'four_of_a_kind' &&
    tableCombo.type === 'single' &&
    tableCombo.topCard.rank === 15
  );
}

/**
 * Validates if challenger combo can beat current tableCombo under the active variant rules.
 */
export function canBeatTienLenCombo(
  challenger: TienLenCombo,
  tableCombo: TienLenCombo | null,
  variant: TienLenVariant,
  remainingAfterPlay?: number
): { ok: true; isChop: boolean } | { ok: false; reason: string } {
  // TLMB forbids ending the round on a 2 (Heo)
  if (
    variant === 'bac' &&
    remainingAfterPlay === 0 &&
    challenger.cards.every((c) => c.rank === 15)
  ) {
    return {
      ok: false,
      reason: 'Luật Miền Bắc cấm đánh lá 2 (Heo) để kết thúc ván!',
    };
  }

  if (!tableCombo) {
    return { ok: true, isChop: false };
  }

  // Chop check (Hàng chặt Heo / chặt Hàng)
  if (isChopPlay(challenger, tableCombo, variant)) {
    return { ok: true, isChop: true };
  }

  if (variant === 'nam') {
    if (challenger.type !== tableCombo.type || challenger.length !== tableCombo.length) {
      return { ok: false, reason: 'Phải đánh cùng bộ và cùng số lá (hoặc dùng hàng chặt).' };
    }
    if (cardPower(challenger.topCard) <= cardPower(tableCombo.topCard)) {
      return { ok: false, reason: 'Bộ bài đánh ra phải lớn hơn bộ trên bàn.' };
    }
    return { ok: true, isChop: false };
  }

  // Miền Bắc (TLMB)
  if (challenger.type !== tableCombo.type || challenger.length !== tableCombo.length) {
    return { ok: false, reason: 'TLMB: Phải đánh cùng bộ, cùng số lá (hoặc tứ quý chặt 2).' };
  }

  if (challenger.type === 'single') {
    const ch = challenger.topCard;
    const tb = tableCombo.topCard;
    if (tb.rank === 15) {
      if (ch.rank !== 15 || ch.suit <= tb.suit) {
        return { ok: false, reason: 'Phải dùng quân 2 chất lớn hơn (hoặc tứ quý) để đè 2.' };
      }
      return { ok: true, isChop: false };
    }
    if (ch.rank === 15) {
      return { ok: true, isChop: false }; // 2 beats any non-2 single regardless of suit
    }
    if (ch.suit !== tb.suit) {
      return { ok: false, reason: `TLMB: Rác thường phải cùng chất ${SUIT_NAMES_VI[tb.suit]}.` };
    }
    if (ch.rank <= tb.rank) {
      return { ok: false, reason: 'Lá bài phải lớn hơn lá trên bàn.' };
    }
    return { ok: true, isChop: false };
  }

  if (challenger.type === 'pair') {
    const tbIsTwo = tableCombo.topCard.rank === 15;
    const chIsTwo = challenger.topCard.rank === 15;
    if (tbIsTwo) {
      if (!chIsTwo || cardPower(challenger.topCard) <= cardPower(tableCombo.topCard)) {
        return { ok: false, reason: 'Phải dùng đôi 2 lớn hơn.' };
      }
      return { ok: true, isChop: false };
    }
    if (chIsTwo) return { ok: true, isChop: false };
    if (isRedSuit(challenger.topCard.suit) !== isRedSuit(tableCombo.topCard.suit)) {
      return { ok: false, reason: 'TLMB: Đôi thường phải đồng màu (cùng Đỏ hoặc cùng Đen).' };
    }
    if (challenger.topCard.rank <= tableCombo.topCard.rank) {
      return { ok: false, reason: 'Đôi đánh ra phải lớn hơn đôi trên bàn.' };
    }
    return { ok: true, isChop: false };
  }

  if (challenger.type === 'triple') {
    if (tableCombo.topCard.rank === 15) {
      return { ok: false, reason: 'Không thể đè sám cô 2.' };
    }
    if (challenger.topCard.rank === 15) return { ok: true, isChop: false };
    if (!sameSuitSet(challenger.cards, tableCombo.cards)) {
      return { ok: false, reason: 'TLMB: Sám cô phải đồng bộ chất.' };
    }
    if (challenger.topCard.rank <= tableCombo.topCard.rank) {
      return { ok: false, reason: 'Sám cô phải lớn hơn.' };
    }
    return { ok: true, isChop: false };
  }

  if (challenger.type === 'straight') {
    if (challenger.topCard.suit !== tableCombo.topCard.suit) {
      return { ok: false, reason: `TLMB: Sảnh phải đồng chất ${SUIT_NAMES_VI[tableCombo.topCard.suit]}.` };
    }
    if (challenger.topCard.rank <= tableCombo.topCard.rank) {
      return { ok: false, reason: 'Sảnh đánh ra phải lớn hơn.' };
    }
    return { ok: true, isChop: false };
  }

  // four_of_a_kind
  if (challenger.topCard.rank <= tableCombo.topCard.rank) {
    return { ok: false, reason: 'Tứ quý đánh ra phải lớn hơn.' };
  }
  return { ok: true, isChop: false };
}

/**
 * Detects Tới Trắng (instant win) right after dealing.
 */
export function checkTienLenInstantWin(
  hand: readonly PlayingCard[],
  variant: TienLenVariant
): string | null {
  if (hand.length < 13) return null;
  const rankCounts = new Map<number, number>();
  for (const c of hand) {
    rankCounts.set(c.rank, (rankCounts.get(c.rank) ?? 0) + 1);
  }
  if (rankCounts.get(15) === 4) {
    return 'Tứ Quý Heo (2)!';
  }
  if (variant === 'nam') {
    // Sảnh rồng: 12 consecutive ranks (3..A)
    let hasDragon = true;
    for (let r = 3; r <= 14; r++) {
      if (!rankCounts.get(r)) {
        hasDragon = false;
        break;
      }
    }
    if (hasDragon) return 'Sảnh Rồng (3→A)!';

    // 6 pairs
    let pairCount = 0;
    for (const [r, cnt] of rankCounts.entries()) {
      if (r <= 15) pairCount += Math.floor(cnt / 2);
    }
    if (pairCount >= 6) return '6 Đôi!';

    // 5 consecutive pairs (no 2)
    let run = 0;
    for (let r = 3; r <= 14; r++) {
      if ((rankCounts.get(r) ?? 0) >= 2) {
        run += 1;
        if (run >= 5) return '5 Đôi Thông!';
      } else {
        run = 0;
      }
    }
  }
  return null;
}

export function computeTienLenRoundScores(
  players: readonly TienLenPlayerState[],
  winnerSeat: number,
  reason: 'empty_hand' | 'instant_win',
  instantWinLabel?: string
): TienLenRoundResult {
  const penalties: Record<number, number> = {};
  const deltas = new Array<number>(players.length).fill(0);

  let totalGain = 0;
  for (const p of players) {
    if (p.seatIndex === winnerSeat) {
      penalties[p.seatIndex] = 0;
      continue;
    }
    const baseLoss = reason === 'instant_win' ? 18 : p.hand.length;
    const isCong = reason === 'empty_hand' && p.hand.length === 13;
    const twoPenalty = p.hand.reduce(
      (sum, c) => sum + (c.rank === 15 ? (isRedSuit(c.suit) ? 4 : 2) : 0),
      0
    );
    const totalLoss = baseLoss + (isCong ? 6 : 0) + twoPenalty;
    penalties[p.seatIndex] = twoPenalty;
    deltas[p.seatIndex] = -totalLoss;
    totalGain += totalLoss;
  }
  deltas[winnerSeat] = totalGain;

  const scores: TienLenScoreRow[] = players.map((p) => {
    const isWin = p.seatIndex === winnerSeat;
    const thoi = penalties[p.seatIndex] ?? 0;
    const note = isWin
      ? reason === 'instant_win'
        ? `Tới trắng: ${instantWinLabel ?? 'Đặc biệt'}`
        : 'Về Nhất!'
      : p.hand.length === 13
      ? `Cóng (${thoi > 0 ? `thối 2 -${thoi}` : '13 lá'})`
      : thoi > 0
      ? `Còn ${p.hand.length} lá · Thối 2 (-${thoi})`
      : `Còn ${p.hand.length} lá`;
    return {
      seatIndex: p.seatIndex,
      name: p.name,
      remainingCards: p.hand.length,
      delta: deltas[p.seatIndex],
      note,
    };
  });

  return {
    winnerSeat,
    reason,
    instantWinLabel,
    penalties,
    scores,
  };
}

export function createInitialTienLenState(options: {
  variant?: TienLenVariant;
  players: Array<{ name: string; isBot: boolean; score?: number }>;
  roundNumber?: number;
  previousWinnerSeat?: number | null;
  rng?: () => number;
}): TienLenGameState {
  const variant = options.variant ?? 'nam';
  const roundNumber = options.roundNumber ?? 1;
  const rng = options.rng ?? Math.random;
  const deck = shuffleDeck(createStandardDeck(), rng);
  const count = Math.max(2, Math.min(4, options.players.length));

  const players: TienLenPlayerState[] = [];
  for (let i = 0; i < count; i++) {
    const hand = sortTienLenHand(deck.slice(i * 13, (i + 1) * 13));
    players.push({
      seatIndex: i,
      name: options.players[i].name,
      isBot: options.players[i].isBot,
      hand,
      hasPassed: false,
      score: options.previousWinnerSeat === undefined ? options.players[i].score ?? 0 : options.players[i].score ?? 0,
    });
  }

  // Determine starting player (lowest card on round 1, previous winner afterwards)
  let starter = 0;
  let requiresLowest = false;
  if (
    typeof options.previousWinnerSeat === 'number' &&
    options.previousWinnerSeat >= 0 &&
    options.previousWinnerSeat < count
  ) {
    starter = options.previousWinnerSeat;
  } else {
    let bestPower = Infinity;
    for (const p of players) {
      for (const c of p.hand) {
        const pw = cardPower(c);
        if (pw < bestPower) {
          bestPower = pw;
          starter = p.seatIndex;
        }
      }
    }
    requiresLowest = true;
  }

  // Check instant win right after deal
  let result: TienLenRoundResult | null = null;
  let lastActionText = `Ván ${roundNumber} · ${players[starter].name} đi trước${requiresLowest ? ` (có ${formatCardShort(players[starter].hand[0])})` : ''}.`;
  for (const p of players) {
    const instant = checkTienLenInstantWin(p.hand, variant);
    if (instant) {
      result = computeTienLenRoundScores(players, p.seatIndex, 'instant_win', instant);
      for (const row of result.scores) {
        players[row.seatIndex].score += row.delta;
      }
      lastActionText = `${p.name} Tới Trắng: ${instant}!`;
      break;
    }
  }

  return {
    variant,
    players,
    activeSeat: starter,
    tableCombo: null,
    lastPlayedBy: null,
    roundNumber,
    firstTurnRequiresLowestCard: requiresLowest,
    lastActionText,
    chopFlash: null,
    result,
  };
}

function nextActiveSeat(
  players: readonly TienLenPlayerState[],
  fromSeat: number,
  skipPassed = true
): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromSeat + step) % n;
    if (!skipPassed || !players[idx].hasPassed) {
      return idx;
    }
  }
  return fromSeat;
}

export function playTienLenCards(
  state: TienLenGameState,
  seatIndex: number,
  cardIds: readonly string[]
): { ok: true; nextState: TienLenGameState; combo: TienLenCombo; isChop: boolean } | { ok: false; message: string } {
  if (state.result) {
    return { ok: false, message: 'Ván bài đã kết thúc.' };
  }
  if (seatIndex !== state.activeSeat) {
    return { ok: false, message: 'Chưa đến lượt đánh của bạn.' };
  }
  const player = state.players[seatIndex];
  if (!player) return { ok: false, message: 'Ghế không hợp lệ.' };

  const uniqueIds = Array.from(new Set(cardIds));
  const selectedCards: PlayingCard[] = [];
  for (const id of uniqueIds) {
    const found = player.hand.find((c) => c.id === id);
    if (!found) {
      return { ok: false, message: 'Có lá bài không nằm trên tay bạn.' };
    }
    selectedCards.push(found);
  }

  const combo = classifyTienLenCombo(selectedCards, state.variant);
  if (!combo) {
    return {
      ok: false,
      message:
        state.variant === 'bac'
          ? 'Bộ bài không hợp lệ theo luật Miền Bắc (đôi đồng màu, sảnh đồng chất).'
          : 'Bộ bài không hợp lệ theo luật Miền Nam.',
    };
  }

  // Round 1 opening turn must contain lowest dealt card (normally 3♠)
  if (state.firstTurnRequiresLowestCard && state.tableCombo === null) {
    const lowest = state.players
      .flatMap((p) => p.hand)
      .sort((a, b) => cardPower(a) - cardPower(b))[0];
    if (lowest && !combo.cards.some((c) => c.id === lowest.id)) {
      return {
        ok: false,
        message: `Lượt đầu tiên phải đánh kèm lá nhỏ nhất ${formatCardShort(lowest)}.`,
      };
    }
  }

  const remainingAfterPlay = player.hand.length - combo.cards.length;
  const beat = canBeatTienLenCombo(combo, state.tableCombo, state.variant, remainingAfterPlay);
  if (!beat.ok) {
    return { ok: false, message: beat.reason };
  }

  const removeSet = new Set(uniqueIds);
  const nextPlayers = state.players.map((p) => ({
    ...p,
    hand: p.seatIndex === seatIndex ? p.hand.filter((c) => !removeSet.has(c.id)) : [...p.hand],
  }));

  const chopFlash = beat.isChop ? `${player.name} CHẶT ${state.tableCombo?.label ?? 'HEO'}!` : null;
  let result: TienLenRoundResult | null = null;
  let lastActionText = beat.isChop
    ? `${player.name} chặt bằng ${combo.label}!`
    : `${player.name} đánh ${combo.label}`;

  if (nextPlayers[seatIndex].hand.length === 0) {
    result = computeTienLenRoundScores(nextPlayers, seatIndex, 'empty_hand');
    for (const row of result.scores) {
      nextPlayers[row.seatIndex].score += row.delta;
    }
    lastActionText = `${player.name} đã hết bài và Về Nhất!`;
  }

  const nextSeat = result ? seatIndex : nextActiveSeat(nextPlayers, seatIndex, true);

  return {
    ok: true,
    combo,
    isChop: beat.isChop,
    nextState: {
      ...state,
      players: nextPlayers,
      activeSeat: nextSeat,
      tableCombo: combo,
      lastPlayedBy: seatIndex,
      firstTurnRequiresLowestCard: false,
      lastActionText,
      chopFlash,
      result,
    },
  };
}

export function passTienLenTurn(
  state: TienLenGameState,
  seatIndex: number
): { ok: true; nextState: TienLenGameState } | { ok: false; message: string } {
  if (state.result) {
    return { ok: false, message: 'Ván bài đã kết thúc.' };
  }
  if (seatIndex !== state.activeSeat) {
    return { ok: false, message: 'Chưa đến lượt của bạn.' };
  }
  if (state.tableCombo === null || state.lastPlayedBy === null) {
    return { ok: false, message: 'Đang mở vòng mới — bạn bắt buộc phải đánh bài!' };
  }

  const nextPlayers = state.players.map((p) =>
    p.seatIndex === seatIndex ? { ...p, hasPassed: true } : { ...p }
  );

  const stillInRound = nextPlayers.filter((p) => !p.hasPassed);
  if (stillInRound.length <= 1) {
    // Round cleared: winner of the trick leads fresh!
    const trickWinner = state.lastPlayedBy;
    const resetPlayers = nextPlayers.map((p) => ({ ...p, hasPassed: false }));
    return {
      ok: true,
      nextState: {
        ...state,
        players: resetPlayers,
        activeSeat: trickWinner,
        tableCombo: null,
        lastPlayedBy: null,
        chopFlash: null,
        lastActionText: `Vòng mới! ${resetPlayers[trickWinner].name} giành lượt đánh trước.`,
      },
    };
  }

  const nextSeat = nextActiveSeat(nextPlayers, seatIndex, true);
  return {
    ok: true,
    nextState: {
      ...state,
      players: nextPlayers,
      activeSeat: nextSeat,
      chopFlash: null,
      lastActionText: `${state.players[seatIndex].name} bỏ lượt.`,
    },
  };
}

/**
 * Generates candidate legal plays (used for Hint button & Bot AI).
 */
export function findLegalTienLenPlays(
  hand: readonly PlayingCard[],
  tableCombo: TienLenCombo | null,
  variant: TienLenVariant,
  mustIncludeCardId?: string
): TienLenCombo[] {
  const sorted = sortTienLenHand(hand);
  const byRank = new Map<number, PlayingCard[]>();
  for (const c of sorted) {
    const arr = byRank.get(c.rank) ?? [];
    arr.push(c);
    byRank.set(c.rank, arr);
  }

  const candidates: TienLenCombo[] = [];
  const pushIfValid = (cards: PlayingCard[]) => {
    if (mustIncludeCardId && !cards.some((c) => c.id === mustIncludeCardId)) return;
    const combo = classifyTienLenCombo(cards, variant);
    if (!combo) return;
    const check = canBeatTienLenCombo(combo, tableCombo, variant, sorted.length - cards.length);
    if (check.ok) {
      candidates.push(combo);
    }
  };

  // Singles
  for (const c of sorted) {
    pushIfValid([c]);
  }

  // Pairs, triples, four-of-a-kind
  for (const group of byRank.values()) {
    if (group.length >= 2) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          pushIfValid([group[i], group[j]]);
        }
      }
    }
    if (group.length >= 3) {
      for (let i = 0; i < group.length - 2; i++) {
        pushIfValid(group.slice(i, i + 3));
      }
    }
    if (group.length === 4) {
      pushIfValid(group);
    }
  }

  // Straights (all valid lengths 3..12)
  const targetStraightLens =
    tableCombo?.type === 'straight'
      ? [tableCombo.length]
      : Array.from({ length: Math.max(0, Math.min(12, sorted.length) - 2) }, (_, i) => i + 3);
  if (variant === 'bac') {
    for (let s = 0; s < 4; s++) {
      const suitCards = sorted.filter((c) => c.suit === s && c.rank !== 15);
      for (const len of targetStraightLens) {
        if (suitCards.length < len) continue;
        for (let i = 0; i <= suitCards.length - len; i++) {
          pushIfValid(suitCards.slice(i, i + len));
        }
      }
    }
  } else {
    const distinctRanks = Array.from(byRank.keys())
      .filter((r) => r !== 15)
      .sort((a, b) => a - b);
    const seenStraightKeys = new Set<string>();
    for (const len of targetStraightLens) {
      for (let i = 0; i <= distinctRanks.length - len; i++) {
        const baseSeq: PlayingCard[] = [];
        let ok = true;
        for (let k = 0; k < len; k++) {
          if (k > 0 && distinctRanks[i + k] !== distinctRanks[i + k - 1] + 1) {
            ok = false;
            break;
          }
          baseSeq.push(byRank.get(distinctRanks[i + k])![0]);
        }
        if (!ok) continue;
        const lowKey = baseSeq.map((c) => c.id).join(',');
        if (!seenStraightKeys.has(lowKey)) {
          seenStraightKeys.add(lowKey);
          pushIfValid(baseSeq);
        }
        // Also emit highest-suit variant of top rank so higher-suit straights beating the table are found
        const topGroup = byRank.get(distinctRanks[i + len - 1])!;
        if (topGroup.length > 1) {
          const highSeq = [...baseSeq.slice(0, -1), topGroup[topGroup.length - 1]];
          const highKey = highSeq.map((c) => c.id).join(',');
          if (!seenStraightKeys.has(highKey)) {
            seenStraightKeys.add(highKey);
            pushIfValid(highSeq);
          }
        }
      }
    }

    // 3 or 4 đôi thông
    const pairRanks = Array.from(byRank.entries())
      .filter(([r, g]) => r !== 15 && g.length >= 2)
      .map(([r]) => r)
      .sort((a, b) => a - b);
    for (const pLen of [3, 4]) {
      for (let i = 0; i <= pairRanks.length - pLen; i++) {
        const seq: PlayingCard[] = [];
        let ok = true;
        for (let k = 0; k < pLen; k++) {
          if (k > 0 && pairRanks[i + k] !== pairRanks[i + k - 1] + 1) {
            ok = false;
            break;
          }
          seq.push(...byRank.get(pairRanks[i + k])!.slice(0, 2));
        }
        if (ok) pushIfValid(seq);
      }
    }
  }

  return candidates.sort((a, b) => {
    if (a.cards.length !== b.cards.length) return a.cards.length - b.cards.length;
    return cardPower(a.topCard) - cardPower(b.topCard);
  });
}

function computeProtectedCardIds(
  hand: readonly PlayingCard[],
  variant: TienLenVariant
): Set<string> {
  const protectedIds = new Set<string>();
  const byRank = new Map<number, PlayingCard[]>();
  for (const c of hand) {
    const arr = byRank.get(c.rank) ?? [];
    arr.push(c);
    byRank.set(c.rank, arr);
  }
  // Protect four-of-a-kind and triples
  for (const group of byRank.values()) {
    if (group.length >= 3) {
      for (const c of group) protectedIds.add(c.id);
    }
  }
  // Protect 3+ đôi thông in TLMN
  if (variant === 'nam') {
    const pairRanks = Array.from(byRank.entries())
      .filter(([r, g]) => r !== 15 && g.length >= 2)
      .map(([r]) => r)
      .sort((a, b) => a - b);
    let runStart = 0;
    while (runStart < pairRanks.length) {
      let runEnd = runStart;
      while (runEnd + 1 < pairRanks.length && pairRanks[runEnd + 1] === pairRanks[runEnd] + 1) {
        runEnd += 1;
      }
      if (runEnd - runStart + 1 >= 3) {
        for (let r = runStart; r <= runEnd; r++) {
          for (const c of byRank.get(pairRanks[r])!.slice(0, 2)) {
            protectedIds.add(c.id);
          }
        }
      }
      runStart = runEnd + 1;
    }
  }
  // Protect long straights (>= 5 cards)
  if (variant === 'nam') {
    const nonTwo = Array.from(byRank.keys())
      .filter((r) => r !== 15)
      .sort((a, b) => a - b);
    let i = 0;
    while (i < nonTwo.length) {
      let j = i;
      while (j + 1 < nonTwo.length && nonTwo[j + 1] === nonTwo[j] + 1) j += 1;
      if (j - i + 1 >= 5) {
        for (let k = i; k <= j; k++) {
          protectedIds.add(byRank.get(nonTwo[k])![0].id);
        }
      }
      i = j + 1;
    }
  }
  return protectedIds;
}

export function chooseTienLenAiMove(
  state: TienLenGameState,
  seatIndex: number,
  difficulty: TienLenDifficulty = 2
): { type: 'play'; cardIds: string[] } | { type: 'pass' } {
  const player = state.players[seatIndex];
  if (!player) return { type: 'pass' };

  const mustInclude =
    state.firstTurnRequiresLowestCard && state.tableCombo === null
      ? state.players
          .flatMap((p) => p.hand)
          .sort((a, b) => cardPower(a) - cardPower(b))[0]?.id
      : undefined;

  const legal = findLegalTienLenPlays(player.hand, state.tableCombo, state.variant, mustInclude);
  if (legal.length === 0) {
    return { type: 'pass' };
  }

  const opponents = state.players.filter((p) => p.seatIndex !== seatIndex);
  const minOppCards = Math.min(...opponents.map((p) => p.hand.length));
  const dangerOneCard = minOppCards === 1;
  const protectedIds =
    difficulty >= 2 ? computeProtectedCardIds(player.hand, state.variant) : new Set<string>();

  const breakPenalty = (combo: TienLenCombo) => {
    if (difficulty <= 1) return 0;
    if (combo.type === 'four_of_a_kind' || combo.type === 'consecutive_pairs') return 0;
    if (combo.type === 'straight' && combo.length >= 5) return 0;
    if (combo.type === 'triple') return 0;
    let broken = 0;
    for (const c of combo.cards) {
      if (protectedIds.has(c.id)) broken += 1;
    }
    return broken;
  };

  // Leading a fresh round
  if (state.tableCombo === null) {
    if (difficulty >= 2 && dangerOneCard) {
      // Avoid feeding a single when an opponent has 1 card left!
      const nonSingles = legal.filter((c) => c.type !== 'single');
      if (nonSingles.length > 0) {
        const bestCombo = [...nonSingles].sort((a, b) => {
          if (a.cards.length !== b.cards.length) return b.cards.length - a.cards.length;
          return cardPower(a.topCard) - cardPower(b.topCard);
        })[0];
        return { type: 'play', cardIds: bestCombo.cards.map((c) => c.id) };
      }
      // Forced to lead a single -> play highest card to block
      const highestSingle = [...legal].sort((a, b) => cardPower(b.topCard) - cardPower(a.topCard))[0];
      return { type: 'play', cardIds: highestSingle.cards.map((c) => c.id) };
    }

    const scored = [...legal].sort((a, b) => {
      const penDiff = breakPenalty(a) - breakPenalty(b);
      if (penDiff !== 0) return penDiff;
      if (difficulty >= 2 && a.cards.length !== b.cards.length) {
        return b.cards.length - a.cards.length;
      }
      return cardPower(a.topCard) - cardPower(b.topCard);
    });
    return { type: 'play', cardIds: scored[0].cards.map((c) => c.id) };
  }

  // Always prefer instant winning play
  const winNow = legal.find((c) => c.cards.length === player.hand.length);
  if (winNow) {
    return { type: 'play', cardIds: winNow.cards.map((c) => c.id) };
  }

  // Prefer chops when opponent plays 2 / choppable combo
  const chopMove = legal.find((c) => isChopPlay(c, state.tableCombo, state.variant));
  if (chopMove && difficulty >= 2) {
    return { type: 'play', cardIds: chopMove.cards.map((c) => c.id) };
  }

  // 1-card-left ("Báo 1 lá") blocking defense on single plays
  if (difficulty >= 2 && dangerOneCard && state.tableCombo.type === 'single') {
    const highestSingle = [...legal].sort((a, b) => cardPower(b.topCard) - cardPower(a.topCard))[0];
    return { type: 'play', cardIds: highestSingle.cards.map((c) => c.id) };
  }

  // Prefer not breaking protected combos (tứ quý, đôi thông, long straights, triples)
  const sortedSafe = [...legal].sort((a, b) => {
    const penDiff = breakPenalty(a) - breakPenalty(b);
    if (penDiff !== 0) return penDiff;
    return cardPower(a.topCard) - cardPower(b.topCard);
  });
  const pick = sortedSafe[0];

  // If the only legal play breaks a protected combo and hand is still large while opponent isn't close, hold!
  if (
    difficulty >= 2 &&
    breakPenalty(pick) > 0 &&
    player.hand.length > 5 &&
    minOppCards > 3
  ) {
    return { type: 'pass' };
  }

  // Save 2 when hand is large unless opponent is close to winning
  if (
    difficulty >= 3 &&
    pick.topCard.rank === 15 &&
    player.hand.length > 5 &&
    minOppCards > 3
  ) {
    return { type: 'pass' };
  }

  // Level 1 occasionally plays slightly suboptimal higher card
  if (difficulty === 1 && legal.length > 1 && player.hand.length > 4) {
    return { type: 'play', cardIds: legal[0].cards.map((c) => c.id) };
  }

  return { type: 'play', cardIds: pick.cards.map((c) => c.id) };
}
