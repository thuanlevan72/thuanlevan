import {
  createStandardDeck,
  type PlayingCard,
  shuffleDeck,
} from './tienLenEngine.ts';

export type PhomPhase = 'draw_or_eat' | 'discard' | 'meld_send' | 'finished';
export type PhomGameMode = 'ai' | 'online';

export interface PhomMeld {
  cards: PlayingCard[];
  kind: 'set' | 'run';
  label: string;
}

export interface PhomOptimalPlan {
  melds: PhomMeld[];
  deadwoodCards: PlayingCard[];
  deadwoodPoints: number;
  allLockedSatisfied: boolean;
}

export interface PhomScoreRow {
  seatIndex: number;
  name: string;
  rankLabel: string;
  deadwoodPoints: number;
  isMom: boolean;
  isU: boolean;
  delta: number;
}

export interface PhomRoundResult {
  winnerSeat: number;
  reason: 'u' | 'u_tron' | 'points';
  scores: PhomScoreRow[];
}

export interface PhomPlayerState {
  seatIndex: number;
  name: string;
  isBot: boolean;
  hand: PlayingCard[];
  discards: PlayingCard[];
  discardCount: number;
  eatenCards: PlayingCard[];
  lockedEatCardIds: string[];
  melds: PhomMeld[];
  hasLaidMelds: boolean;
  score: number;
}

export interface PhomGameState {
  players: PhomPlayerState[];
  deck: PlayingCard[];
  activeSeat: number;
  lastDiscardBy: number | null;
  phase: PhomPhase;
  roundNumber: number;
  lastActionText: string;
  result: PhomRoundResult | null;
}

export interface PhomSendTarget {
  card: PlayingCard;
  targetSeat: number;
  targetMeldIndex: number;
  targetMeldLabel: string;
}

/**
 * Phỏm numeric value: A=1, 2=2, 3..10=face, J=11, Q=12, K=13.
 */
export function phomCardValue(card: PlayingCard): number {
  if (card.rank === 14) return 1; // A
  if (card.rank === 15) return 2; // 2
  return card.rank; // 3..13
}

export function sortPhomHand(cards: readonly PlayingCard[]): PlayingCard[] {
  return [...cards].sort((a, b) => {
    const va = phomCardValue(a);
    const vb = phomCardValue(b);
    if (va !== vb) return va - vb;
    return a.suit - b.suit;
  });
}

export function isValidPhomMeld(cards: readonly PlayingCard[]): { valid: true; kind: 'set' | 'run' } | { valid: false } {
  if (cards.length < 3) return { valid: false };
  const sorted = sortPhomHand(cards);

  // Set (Sáp): same rank, distinct suits
  if (sorted.every((c) => c.rank === sorted[0].rank)) {
    const uniqueSuits = new Set(sorted.map((c) => c.suit));
    if (uniqueSuits.size === sorted.length) {
      return { valid: true, kind: 'set' };
    }
    return { valid: false };
  }

  // Run (Dây): same suit, consecutive Phỏm values (A-2-3 .. J-Q-K)
  const firstSuit = sorted[0].suit;
  if (!sorted.every((c) => c.suit === firstSuit)) return { valid: false };
  for (let i = 1; i < sorted.length; i++) {
    if (phomCardValue(sorted[i]) !== phomCardValue(sorted[i - 1]) + 1) {
      return { valid: false };
    }
  }
  return { valid: true, kind: 'run' };
}

function buildMeldLabel(cards: readonly PlayingCard[], kind: 'set' | 'run'): string {
  const rankLbl = (r: number) =>
    r === 14 ? 'A' : r === 15 ? '2' : r === 11 ? 'J' : r === 12 ? 'Q' : r === 13 ? 'K' : String(r);
  const suits = ['♠', '♣', '♦', '♥'];
  if (kind === 'set') {
    return `Bộ ${cards.length} lá ${rankLbl(cards[0].rank)}`;
  }
  const sorted = sortPhomHand(cards);
  return `Dây ${rankLbl(sorted[0].rank)}–${rankLbl(sorted[sorted.length - 1].rank)}${suits[sorted[0].suit]}`;
}

function generateAllCandidateMelds(hand: readonly PlayingCard[]): Array<{ cards: PlayingCard[]; mask: number; kind: 'set' | 'run' }> {
  const n = hand.length;
  const out: Array<{ cards: PlayingCard[]; mask: number; kind: 'set' | 'run' }> = [];

  // 1) Sets by rank
  const byRank = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const arr = byRank.get(hand[i].rank) ?? [];
    arr.push(i);
    byRank.set(hand[i].rank, arr);
  }
  for (const idxs of byRank.values()) {
    if (idxs.length >= 3) {
      // All 3-card subsets
      for (let a = 0; a < idxs.length; a++) {
        for (let b = a + 1; b < idxs.length; b++) {
          for (let c = b + 1; c < idxs.length; c++) {
            const cards = [hand[idxs[a]], hand[idxs[b]], hand[idxs[c]]];
            out.push({ cards, mask: (1 << idxs[a]) | (1 << idxs[b]) | (1 << idxs[c]), kind: 'set' });
          }
        }
      }
      if (idxs.length === 4) {
        const cards = idxs.map((idx) => hand[idx]);
        const mask = idxs.reduce((m, idx) => m | (1 << idx), 0);
        out.push({ cards, mask, kind: 'set' });
      }
    }
  }

  // 2) Runs by suit
  for (let suit = 0; suit < 4; suit++) {
    const suitIdxs = hand
      .map((c, idx) => ({ c, idx, val: phomCardValue(c) }))
      .filter((x) => x.c.suit === suit)
      .sort((a, b) => a.val - b.val);

    for (let i = 0; i < suitIdxs.length; i++) {
      let mask = 1 << suitIdxs[i].idx;
      const runCards: PlayingCard[] = [suitIdxs[i].c];
      for (let j = i + 1; j < suitIdxs.length; j++) {
        if (suitIdxs[j].val !== suitIdxs[j - 1].val + 1) break;
        mask |= 1 << suitIdxs[j].idx;
        runCards.push(suitIdxs[j].c);
        if (runCards.length >= 3) {
          out.push({ cards: [...runCards], mask, kind: 'run' });
        }
      }
    }
  }

  return out;
}

/**
 * Exact backtracking solver maximizing total meld card value (minimizing deadwood points),
 * while ensuring all locked eaten cards belong to at least one formed meld.
 */
export function solveOptimalPhomMelds(
  rawHand: readonly PlayingCard[],
  lockedCardIds: readonly string[] = []
): PhomOptimalPlan {
  const hand = sortPhomHand(rawHand);
  const n = hand.length;
  const lockedSet = new Set(lockedCardIds);
  let lockedMask = 0;
  for (let i = 0; i < n; i++) {
    if (lockedSet.has(hand[i].id)) {
      lockedMask |= 1 << i;
    }
  }

  const totalPoints = hand.reduce((sum, c) => sum + phomCardValue(c), 0);
  const allCandidates = generateAllCandidateMelds(hand);

  let bestDeadwood = totalPoints + 1;
  let bestMelds: Array<{ cards: PlayingCard[]; kind: 'set' | 'run' }> = [];
  let bestMask = 0;
  let bestAllLocked = lockedMask === 0;

  const chosen: Array<{ cards: PlayingCard[]; kind: 'set' | 'run' }> = [];

  const dfs = (startIdx: number, usedMask: number, usedPoints: number) => {
    const lockedOk = (usedMask & lockedMask) === lockedMask;
    const deadwood = totalPoints - usedPoints;

    if (
      (lockedOk && !bestAllLocked) ||
      (lockedOk === bestAllLocked &&
        (deadwood < bestDeadwood ||
          (deadwood === bestDeadwood && chosen.length > bestMelds.length)))
    ) {
      bestAllLocked = lockedOk;
      bestDeadwood = deadwood;
      bestMask = usedMask;
      bestMelds = [...chosen];
    }

    for (let i = startIdx; i < allCandidates.length; i++) {
      const cand = allCandidates[i];
      if ((cand.mask & usedMask) !== 0) continue;
      chosen.push(cand);
      const pts = cand.cards.reduce((s, c) => s + phomCardValue(c), 0);
      dfs(i + 1, usedMask | cand.mask, usedPoints + pts);
      chosen.pop();
    }
  };

  dfs(0, 0, 0);

  const deadwoodCards: PlayingCard[] = [];
  for (let i = 0; i < n; i++) {
    if ((bestMask & (1 << i)) === 0) {
      deadwoodCards.push(hand[i]);
    }
  }

  return {
    melds: bestMelds.map((m) => ({
      cards: sortPhomHand(m.cards),
      kind: m.kind,
      label: buildMeldLabel(m.cards, m.kind),
    })),
    deadwoodCards,
    deadwoodPoints: deadwoodCards.reduce((s, c) => s + phomCardValue(c), 0),
    allLockedSatisfied: bestAllLocked,
  };
}

export function createInitialPhomState(options: {
  players: Array<{ name: string; isBot: boolean; score?: number }>;
  previousWinnerSeat?: number | null;
  rng?: () => number;
}): PhomGameState {
  const rng = options.rng ?? Math.random;
  const count = Math.max(2, Math.min(4, options.players.length));
  const deck = shuffleDeck(createStandardDeck(), rng);
  const starter =
    typeof options.previousWinnerSeat === 'number' &&
    options.previousWinnerSeat >= 0 &&
    options.previousWinnerSeat < count
      ? options.previousWinnerSeat
      : 0;

  let cursor = 0;
  const players: PhomPlayerState[] = [];
  for (let i = 0; i < count; i++) {
    const dealSize = i === starter ? 10 : 9;
    players.push({
      seatIndex: i,
      name: options.players[i].name,
      isBot: options.players[i].isBot,
      hand: sortPhomHand(deck.slice(cursor, cursor + dealSize)),
      discards: [],
      discardCount: 0,
      eatenCards: [],
      lockedEatCardIds: [],
      melds: [],
      hasLaidMelds: false,
      score: options.players[i].score ?? 0,
    });
    cursor += dealSize;
  }

  return {
    players,
    deck: deck.slice(cursor),
    activeSeat: starter,
    lastDiscardBy: null,
    phase: 'discard', // First player starts with 10 cards and discards first
    roundNumber: 1,
    lastActionText: `${players[starter].name} được 10 lá — hãy đánh lá rác đầu tiên.`,
    result: null,
  };
}

function getPreviousDiscardCard(state: PhomGameState, seatIndex: number): { card: PlayingCard; fromSeat: number } | null {
  if (state.lastDiscardBy === null) return null;
  const prevSeat = (seatIndex - 1 + state.players.length) % state.players.length;
  if (state.lastDiscardBy !== prevSeat) return null;
  const prevPlayer = state.players[prevSeat];
  if (!prevPlayer || prevPlayer.discards.length === 0) return null;
  return {
    card: prevPlayer.discards[prevPlayer.discards.length - 1],
    fromSeat: prevSeat,
  };
}

export function canEatPhomDiscard(state: PhomGameState, seatIndex: number): PlayingCard | null {
  if (state.result || state.phase !== 'draw_or_eat' || state.activeSeat !== seatIndex) return null;
  const player = state.players[seatIndex];
  if (!player || player.eatenCards.length >= 3) return null;
  const prev = getPreviousDiscardCard(state, seatIndex);
  if (!prev) return null;
  const trialHand = [...player.hand, prev.card];
  const trialLocked = [...player.lockedEatCardIds, prev.card.id];
  const plan = solveOptimalPhomMelds(trialHand, trialLocked);
  return plan.allLockedSatisfied && plan.melds.length > player.melds.length ? prev.card : null;
}

function finalizePhomRound(
  players: PhomPlayerState[],
  winnerSeat: number,
  reason: 'u' | 'u_tron' | 'points'
): PhomRoundResult {
  const count = players.length;
  const deltas = new Array<number>(count).fill(0);
  const deadwoods = players.map((p) =>
    p.hand.reduce((sum, c) => sum + phomCardValue(c), 0)
  );
  const isMomArr = players.map((p) => p.melds.length === 0);

  if (reason === 'u' || reason === 'u_tron') {
    const unitLoss = reason === 'u_tron' ? 10 : 5;
    let totalGain = 0;
    for (let i = 0; i < count; i++) {
      if (i === winnerSeat) continue;
      deltas[i] = -unitLoss;
      totalGain += unitLoss;
    }
    deltas[winnerSeat] = totalGain;
    for (const p of players) p.score += deltas[p.seatIndex];
    return {
      winnerSeat,
      reason,
      scores: players.map((p) => ({
        seatIndex: p.seatIndex,
        name: p.name,
        rankLabel: p.seatIndex === winnerSeat ? (reason === 'u_tron' ? 'Ù TRÒN!' : 'Ù!') : 'Thua Ù',
        deadwoodPoints: deadwoods[p.seatIndex],
        isMom: isMomArr[p.seatIndex],
        isU: p.seatIndex === winnerSeat,
        delta: deltas[p.seatIndex],
      })),
    };
  }

  // Standard points ranking (non-Móm first, ascending deadwood)
  const ordered = [...players].sort((a, b) => {
    if (isMomArr[a.seatIndex] !== isMomArr[b.seatIndex]) {
      return isMomArr[a.seatIndex] ? 1 : -1;
    }
    if (deadwoods[a.seatIndex] !== deadwoods[b.seatIndex]) {
      return deadwoods[a.seatIndex] - deadwoods[b.seatIndex];
    }
    return a.seatIndex - b.seatIndex;
  });

  const rankNames = ['Nhất', 'Nhì', 'Ba', 'Bét'];
  let totalWin = 0;
  for (let r = 1; r < ordered.length; r++) {
    const p = ordered[r];
    const loss = isMomArr[p.seatIndex] ? 4 : r;
    deltas[p.seatIndex] = -loss;
    totalWin += loss;
  }
  deltas[ordered[0].seatIndex] = totalWin;
  for (const p of players) p.score += deltas[p.seatIndex];

  return {
    winnerSeat: ordered[0].seatIndex,
    reason: 'points',
    scores: players.map((p) => {
      const place = ordered.findIndex((o) => o.seatIndex === p.seatIndex);
      return {
        seatIndex: p.seatIndex,
        name: p.name,
        rankLabel: isMomArr[p.seatIndex] ? 'Móm (Cháy)' : rankNames[place] ?? `#${place + 1}`,
        deadwoodPoints: deadwoods[p.seatIndex],
        isMom: isMomArr[p.seatIndex],
        isU: false,
        delta: deltas[p.seatIndex],
      };
    }),
  };
}

function checkInstantU(player: PhomPlayerState): 'u' | 'u_tron' | null {
  const plan = solveOptimalPhomMelds(player.hand, player.lockedEatCardIds);
  if (plan.allLockedSatisfied && plan.melds.length > 0 && plan.deadwoodPoints === 0) {
    return player.hand.length >= 10 && player.discards.length === 0 ? 'u_tron' : 'u';
  }
  return null;
}

export function drawPhomFromDeck(
  state: PhomGameState,
  seatIndex: number
): { ok: true; nextState: PhomGameState; drawnCard: PlayingCard } | { ok: false; message: string } {
  if (state.result) return { ok: false, message: 'Ván Phỏm đã kết thúc.' };
  if (state.activeSeat !== seatIndex || state.phase !== 'draw_or_eat') {
    return { ok: false, message: 'Hiện không thể bốc nọc.' };
  }
  if (state.deck.length === 0) {
    return { ok: false, message: 'Nọc đã hết bài.' };
  }

  const drawnCard = state.deck[0];
  const nextDeck = state.deck.slice(1);
  const nextPlayers = state.players.map((p) =>
    p.seatIndex === seatIndex ? { ...p, hand: sortPhomHand([...p.hand, drawnCard]) } : { ...p }
  );

  // Check if player hit Ù after drawing
  const uType = checkInstantU(nextPlayers[seatIndex]);
  if (uType) {
    const plan = solveOptimalPhomMelds(nextPlayers[seatIndex].hand, nextPlayers[seatIndex].lockedEatCardIds);
    nextPlayers[seatIndex].melds = plan.melds;
    nextPlayers[seatIndex].hand = plan.deadwoodCards;
    nextPlayers[seatIndex].hasLaidMelds = true;
    const result = finalizePhomRound(nextPlayers, seatIndex, uType);
    return {
      ok: true,
      drawnCard,
      nextState: {
        ...state,
        players: nextPlayers,
        deck: nextDeck,
        phase: 'finished',
        lastActionText: `${nextPlayers[seatIndex].name} ${uType === 'u_tron' ? 'Ù TRÒN!' : 'Ù!'}`,
        result,
      },
    };
  }

  return enterPostDrawPhase(state, nextPlayers, nextDeck, seatIndex, drawnCard, `${nextPlayers[seatIndex].name} bốc 1 lá từ nọc.`);
}

export function eatPhomDiscard(
  state: PhomGameState,
  seatIndex: number
): { ok: true; nextState: PhomGameState; eatenCard: PlayingCard } | { ok: false; message: string } {
  const eatable = canEatPhomDiscard(state, seatIndex);
  if (!eatable) {
    return { ok: false, message: 'Lá bài rác này không ghép thành Phỏm hợp lệ.' };
  }
  const prevSeat = (seatIndex - 1 + state.players.length) % state.players.length;
  const nextPlayers = state.players.map((p) => {
    if (p.seatIndex === prevSeat) {
      return { ...p, discards: p.discards.slice(0, -1) };
    }
    if (p.seatIndex === seatIndex) {
      return {
        ...p,
        hand: sortPhomHand([...p.hand, eatable]),
        eatenCards: [...p.eatenCards, eatable],
        lockedEatCardIds: [...p.lockedEatCardIds, eatable.id],
      };
    }
    return { ...p };
  });

  const uType = checkInstantU(nextPlayers[seatIndex]);
  if (uType) {
    const plan = solveOptimalPhomMelds(nextPlayers[seatIndex].hand, nextPlayers[seatIndex].lockedEatCardIds);
    nextPlayers[seatIndex].melds = plan.melds;
    nextPlayers[seatIndex].hand = plan.deadwoodCards;
    nextPlayers[seatIndex].hasLaidMelds = true;
    const result = finalizePhomRound(nextPlayers, seatIndex, uType);
    return {
      ok: true,
      eatenCard: eatable,
      nextState: {
        ...state,
        players: nextPlayers,
        phase: 'finished',
        lastActionText: `${nextPlayers[seatIndex].name} ăn bài và ${uType === 'u_tron' ? 'Ù TRÒN!' : 'Ù!'}`,
        result,
      },
    };
  }

  const entered = enterPostDrawPhase(
    state,
    nextPlayers,
    state.deck,
    seatIndex,
    eatable,
    `${nextPlayers[seatIndex].name} ăn lá rác của ${state.players[prevSeat].name}!`
  );
  return {
    ok: true,
    eatenCard: eatable,
    nextState: entered.nextState,
  };
}

function enterPostDrawPhase(
  state: PhomGameState,
  nextPlayers: PhomPlayerState[],
  nextDeck: PlayingCard[],
  seatIndex: number,
  drawnCard: PlayingCard,
  actionText: string
): { ok: true; nextState: PhomGameState; drawnCard: PlayingCard } {
  const player = nextPlayers[seatIndex];
  const isFinalRoundTurn = player.discardCount >= 3;

  if (isFinalRoundTurn) {
    // Automatically lay down optimal melds on round 4
    const plan = solveOptimalPhomMelds(player.hand, player.lockedEatCardIds);
    player.melds = plan.melds;
    player.hand = plan.deadwoodCards;
    player.hasLaidMelds = true;
    player.lockedEatCardIds = [];

    const sendables = findSendablePhomCards(player.hand, nextPlayers, seatIndex);
    if (player.melds.length > 0 && sendables.length > 0) {
      return {
        ok: true,
        drawnCard,
        nextState: {
          ...state,
          players: nextPlayers,
          deck: nextDeck,
          phase: 'meld_send',
          lastActionText: `${player.name} đã hạ phỏm — có thể gửi bài hoặc đánh lá cuối.`,
        },
      };
    }
  }

  return {
    ok: true,
    drawnCard,
    nextState: {
      ...state,
      players: nextPlayers,
      deck: nextDeck,
      phase: 'discard',
      lastActionText: actionText,
    },
  };
}

export function findSendablePhomCards(
  hand: readonly PlayingCard[],
  players: readonly PhomPlayerState[],
  selfSeat: number
): PhomSendTarget[] {
  const out: PhomSendTarget[] = [];
  const self = players[selfSeat];
  if (!self || self.melds.length === 0) return out;

  for (const targetPlayer of players) {
    if (targetPlayer.seatIndex === selfSeat) continue;
    if (!targetPlayer.hasLaidMelds) continue;
    targetPlayer.melds.forEach((meld, meldIdx) => {
      for (const card of hand) {
        if (isValidPhomMeld([...meld.cards, card]).valid) {
          out.push({
            card,
            targetSeat: targetPlayer.seatIndex,
            targetMeldIndex: meldIdx,
            targetMeldLabel: `${targetPlayer.name} (${meld.label})`,
          });
        }
      }
    });
  }
  return out;
}

export function sendPhomCardToMeld(
  state: PhomGameState,
  seatIndex: number,
  cardId: string,
  targetSeat: number,
  targetMeldIndex: number
): { ok: true; nextState: PhomGameState } | { ok: false; message: string } {
  if (state.result || state.activeSeat !== seatIndex || state.phase !== 'meld_send') {
    return { ok: false, message: 'Hiện không ở bước gửi bài.' };
  }
  const sender = state.players[seatIndex];
  const receiver = state.players[targetSeat];
  const card = sender?.hand.find((c) => c.id === cardId);
  const targetMeld = receiver?.melds[targetMeldIndex];
  if (!card || !receiver || !targetMeld || targetSeat === seatIndex) {
    return { ok: false, message: 'Mục tiêu gửi bài không hợp lệ.' };
  }
  const nextMeldCards = sortPhomHand([...targetMeld.cards, card]);
  const check = isValidPhomMeld(nextMeldCards);
  if (!check.valid) {
    return { ok: false, message: 'Lá bài này không ghép vừa vào Phỏm đã chọn.' };
  }

  const nextPlayers = state.players.map((p) => {
    if (p.seatIndex === seatIndex) {
      return { ...p, hand: p.hand.filter((c) => c.id !== cardId) };
    }
    if (p.seatIndex === targetSeat) {
      return {
        ...p,
        melds: p.melds.map((m, idx) =>
          idx === targetMeldIndex
            ? { cards: nextMeldCards, kind: check.kind, label: buildMeldLabel(nextMeldCards, check.kind) }
            : m
        ),
      };
    }
    return { ...p };
  });

  // Check if sending emptied hand -> Ù!
  if (nextPlayers[seatIndex].hand.length === 0) {
    const result = finalizePhomRound(nextPlayers, seatIndex, 'u');
    return {
      ok: true,
      nextState: {
        ...state,
        players: nextPlayers,
        phase: 'finished',
        lastActionText: `${sender.name} gửi hết bài và Ù!`,
        result,
      },
    };
  }

  return {
    ok: true,
    nextState: {
      ...state,
      players: nextPlayers,
      lastActionText: `${sender.name} gửi bài vào phỏm của ${receiver.name}.`,
    },
  };
}

export function finishPhomMeldSendPhase(
  state: PhomGameState,
  seatIndex: number
): { ok: true; nextState: PhomGameState } | { ok: false; message: string } {
  if (state.result || state.activeSeat !== seatIndex || state.phase !== 'meld_send') {
    return { ok: false, message: 'Hiện không ở bước gửi bài.' };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      phase: 'discard',
      lastActionText: `${state.players[seatIndex].name} chuẩn bị đánh lá bài cuối.`,
    },
  };
}

export function canDiscardPhomCard(
  state: PhomGameState,
  seatIndex: number,
  cardId: string
): boolean {
  const player = state.players[seatIndex];
  if (!player || state.activeSeat !== seatIndex || state.phase !== 'discard') return false;
  if (!player.hand.some((c) => c.id === cardId)) return false;
  if (player.lockedEatCardIds.includes(cardId)) return false;

  const remaining = player.hand.filter((c) => c.id !== cardId);
  if (player.lockedEatCardIds.length > 0) {
    const plan = solveOptimalPhomMelds(remaining, player.lockedEatCardIds);
    return plan.allLockedSatisfied;
  }
  return true;
}

export function discardPhomCard(
  state: PhomGameState,
  seatIndex: number,
  cardId: string
): { ok: true; nextState: PhomGameState; discarded: PlayingCard } | { ok: false; message: string } {
  if (state.result) return { ok: false, message: 'Ván Phỏm đã kết thúc.' };
  if (state.activeSeat !== seatIndex || state.phase !== 'discard') {
    return { ok: false, message: 'Chưa đến bước đánh rác.' };
  }
  if (!canDiscardPhomCard(state, seatIndex, cardId)) {
    return { ok: false, message: 'Không thể đánh lá bài đang khóa trong Phỏm đã ăn.' };
  }

  const player = state.players[seatIndex];
  const discarded = player.hand.find((c) => c.id === cardId)!;
  const nextPlayers = state.players.map((p) =>
    p.seatIndex === seatIndex
      ? {
          ...p,
          hand: p.hand.filter((c) => c.id !== cardId),
          discards: [...p.discards, discarded],
          discardCount: p.discardCount + 1,
        }
      : { ...p }
  );

  // Check for classic 9-card Ù right after discarding the 10th junk card
  const postDiscardU = checkInstantU(nextPlayers[seatIndex]);
  if (postDiscardU) {
    const plan = solveOptimalPhomMelds(
      nextPlayers[seatIndex].hand,
      nextPlayers[seatIndex].lockedEatCardIds
    );
    nextPlayers[seatIndex].melds = plan.melds;
    nextPlayers[seatIndex].hand = plan.deadwoodCards;
    nextPlayers[seatIndex].hasLaidMelds = true;
    nextPlayers[seatIndex].lockedEatCardIds = [];
    const result = finalizePhomRound(nextPlayers, seatIndex, 'u');
    return {
      ok: true,
      discarded,
      nextState: {
        ...state,
        players: nextPlayers,
        lastDiscardBy: seatIndex,
        phase: 'finished',
        lastActionText: `${player.name} đánh rác và Ù!`,
        result,
      },
    };
  }

  // Check if all players have finished 4 discards -> score round
  const allDone = nextPlayers.every((p) => p.discardCount >= 4);
  if (allDone) {
    for (const p of nextPlayers) {
      if (!p.hasLaidMelds) {
        const plan = solveOptimalPhomMelds(p.hand, p.lockedEatCardIds);
        p.melds = plan.melds;
        p.hand = plan.deadwoodCards;
        p.hasLaidMelds = true;
        p.lockedEatCardIds = [];
      }
    }
    const result = finalizePhomRound(nextPlayers, seatIndex, 'points');
    return {
      ok: true,
      discarded,
      nextState: {
        ...state,
        players: nextPlayers,
        lastDiscardBy: seatIndex,
        phase: 'finished',
        lastActionText: `Hạ bài tính điểm! ${nextPlayers[result.winnerSeat].name} Về Nhất.`,
        result,
      },
    };
  }

  const nextSeat = (seatIndex + 1) % nextPlayers.length;
  const minDiscards = Math.min(...nextPlayers.map((p) => p.discardCount));
  return {
    ok: true,
    discarded,
    nextState: {
      ...state,
      players: nextPlayers,
      activeSeat: nextSeat,
      lastDiscardBy: seatIndex,
      phase: 'draw_or_eat',
      roundNumber: Math.min(4, minDiscards + 1),
      lastActionText: `${player.name} đánh lá rác. Đến lượt ${nextPlayers[nextSeat].name}.`,
    },
  };
}

export type PhomDifficulty = 1 | 2 | 3;

export type PhomAiAction =
  | { type: 'eat' }
  | { type: 'draw' }
  | { type: 'send'; cardId: string; targetSeat: number; targetMeldIndex: number }
  | { type: 'finish_send' }
  | { type: 'discard'; cardId: string };

function phomRunOrderValue(rank: PlayingCard['rank']): number {
  if (rank === 14) return 1;
  if (rank === 15) return 2;
  return rank;
}

function collectSeenCards(state: PhomGameState): PlayingCard[] {
  const seen: PlayingCard[] = [];
  for (const p of state.players) {
    seen.push(...p.discards);
    for (const m of p.melds) seen.push(...m.cards);
  }
  return seen;
}

function computePhomCardKeepScore(
  card: PlayingCard,
  deadwood: readonly PlayingCard[],
  seenCards: readonly PlayingCard[],
  difficulty: PhomDifficulty,
  isChotTurn: boolean
): number {
  const val = phomCardValue(card);
  if (difficulty <= 1) {
    return -val;
  }

  let caBonus = 0;
  let sameRankAlive = 0;
  for (const other of deadwood) {
    if (other.id === card.id) continue;
    if (other.rank === card.rank) {
      // Pair (đôi cạ)
      caBonus += 14;
      sameRankAlive += 1;
    } else if (other.suit === card.suit) {
      const diff = Math.abs(phomRunOrderValue(other.rank) - phomRunOrderValue(card.rank));
      if (diff === 1) caBonus += 12; // Adjacent same-suit run draw
      else if (diff === 2) caBonus += 7; // 1-gap same-suit run draw
    }
  }

  // Count how many copies of this rank have already been discarded/melded
  const seenSameRank = seenCards.filter((s) => s.rank === card.rank).length;
  if (sameRankAlive === 0 && seenSameRank >= 2) {
    caBonus -= 4; // Dead card, safe to discard
  }

  // On Chốt turn (round 4), Level 3 strongly avoids feeding the next player an eat!
  let chotSafetyBonus = 0;
  if (difficulty >= 3 && isChotTurn) {
    // Cards already seen multiple times or completely dead in suit are much safer for Chốt
    chotSafetyBonus -= seenSameRank * 7;
    const sameSuitNearSeen = seenCards.filter(
      (s) =>
        s.suit === card.suit &&
        Math.abs(phomRunOrderValue(s.rank) - phomRunOrderValue(card.rank)) <= 2
    ).length;
    chotSafetyBonus -= sameSuitNearSeen * 3;
    // Slightly favor discarding isolated cards already dropped earlier
    if (seenCards.some((s) => s.rank === card.rank)) {
      chotSafetyBonus -= 5;
    }
  }

  // Higher return score = better to KEEP; lowest score = best to DISCARD
  return caBonus + chotSafetyBonus - val * 0.65;
}

export function choosePhomAiAction(
  state: PhomGameState,
  seatIndex: number,
  difficulty: PhomDifficulty = 2
): PhomAiAction {
  const player = state.players[seatIndex];
  if (!player) return { type: 'draw' };

  if (state.phase === 'draw_or_eat') {
    const eatable = canEatPhomDiscard(state, seatIndex);
    if (eatable) {
      // Eating on early turns is great; at difficulty 3 skip only if it creates massive locked deadwood
      if (difficulty <= 2) return { type: 'eat' };
      const afterEatPlan = solveOptimalPhomMelds(
        [...player.hand, eatable],
        [...player.lockedEatCardIds, eatable.id]
      );
      if (afterEatPlan.allLockedSatisfied) {
        return { type: 'eat' };
      }
    }
    return { type: 'draw' };
  }

  if (state.phase === 'meld_send') {
    const sendables = findSendablePhomCards(player.hand, state.players, seatIndex);
    if (sendables.length > 0) {
      const best = [...sendables].sort((a, b) => phomCardValue(b.card) - phomCardValue(a.card))[0];
      return {
        type: 'send',
        cardId: best.card.id,
        targetSeat: best.targetSeat,
        targetMeldIndex: best.targetMeldIndex,
      };
    }
    return { type: 'finish_send' };
  }

  const plan = solveOptimalPhomMelds(player.hand, player.lockedEatCardIds);
  const deadwoodPool = plan.deadwoodCards.filter((c) => canDiscardPhomCard(state, seatIndex, c.id));
  const pool =
    deadwoodPool.length > 0
      ? deadwoodPool
      : player.hand.filter((c) => canDiscardPhomCard(state, seatIndex, c.id));

  const seenCards = collectSeenCards(state);
  const isChotTurn = player.discardCount === 3;
  const pick =
    [...pool].sort(
      (a, b) =>
        computePhomCardKeepScore(a, plan.deadwoodCards, seenCards, difficulty, isChotTurn) -
        computePhomCardKeepScore(b, plan.deadwoodCards, seenCards, difficulty, isChotTurn)
    )[0] ?? player.hand[0];

  return { type: 'discard', cardId: pick.id };
}
