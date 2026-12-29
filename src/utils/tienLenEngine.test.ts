import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canBeatTienLenCombo,
  checkTienLenInstantWin,
  chooseTienLenAiMove,
  classifyTienLenCombo,
  createInitialTienLenState,
  findLegalTienLenPlays,
  passTienLenTurn,
  type PlayingCard,
  playTienLenCards,
} from './tienLenEngine.ts';

const card = (rank: PlayingCard['rank'], suit: PlayingCard['suit']): PlayingCard => ({
  id: `${rank}-${suit}`,
  rank,
  suit,
});

test('Tien Len Mien Nam validates combos, 3/4 doi thong, tu quy chops, and toi trang', () => {
  const twoSpade = classifyTienLenCombo([card(15, 0)], 'nam')!;
  const twoHeart = classifyTienLenCombo([card(15, 3)], 'nam')!;
  const pairTwos = classifyTienLenCombo([card(15, 0), card(15, 2)], 'nam')!;
  const threePairs = classifyTienLenCombo(
    [card(4, 0), card(4, 1), card(5, 0), card(5, 2), card(6, 1), card(6, 3)],
    'nam'
  )!;
  const fourKind = classifyTienLenCombo([card(9, 0), card(9, 1), card(9, 2), card(9, 3)], 'nam')!;
  const fourPairs = classifyTienLenCombo(
    [card(7, 0), card(7, 1), card(8, 0), card(8, 2), card(9, 1), card(9, 3), card(10, 0), card(10, 2)],
    'nam'
  )!;

  assert.equal(threePairs.type, 'consecutive_pairs');
  assert.equal(canBeatTienLenCombo(threePairs, twoHeart, 'nam').ok, true);
  assert.equal(canBeatTienLenCombo(fourKind, pairTwos, 'nam').ok, true);
  assert.equal(canBeatTienLenCombo(fourKind, threePairs, 'nam').ok, true);
  assert.equal(canBeatTienLenCombo(fourPairs, fourKind, 'nam').ok, true);
  assert.equal(canBeatTienLenCombo(twoSpade, twoHeart, 'nam').ok, false);

  // Instant win: Sảnh rồng 3..A
  const dragon = [
    ...Array.from({ length: 12 }, (_, i) => card((3 + i) as PlayingCard['rank'], 0)),
    card(15, 1),
  ];
  assert.ok(checkTienLenInstantWin(dragon, 'nam')?.includes('Sảnh Rồng'));
});

test('Tien Len Mien Bac enforces same-suit singles/straights, same-color pairs, chop 2, and forbids ending on 2', () => {
  // Mixed-color pair is invalid in TLMB
  assert.equal(classifyTienLenCombo([card(8, 0), card(8, 3)], 'bac'), null);
  // Same-color black pair is valid
  const pairBlack8 = classifyTienLenCombo([card(8, 0), card(8, 1)], 'bac')!;
  const pairBlack10 = classifyTienLenCombo([card(10, 0), card(10, 1)], 'bac')!;
  const pairRed10 = classifyTienLenCombo([card(10, 2), card(10, 3)], 'bac')!;
  assert.equal(canBeatTienLenCombo(pairBlack10, pairBlack8, 'bac').ok, true);
  assert.equal(canBeatTienLenCombo(pairRed10, pairBlack8, 'bac').ok, false);

  // Mixed-suit straight invalid in TLMB, same-suit straight valid
  assert.equal(classifyTienLenCombo([card(4, 0), card(5, 1), card(6, 0)], 'bac'), null);
  const strSpade = classifyTienLenCombo([card(4, 0), card(5, 0), card(6, 0)], 'bac')!;
  const strSpadeHigh = classifyTienLenCombo([card(5, 0), card(6, 0), card(7, 0)], 'bac')!;
  const strHeartHigh = classifyTienLenCombo([card(5, 3), card(6, 3), card(7, 3)], 'bac')!;
  assert.equal(canBeatTienLenCombo(strSpadeHigh, strSpade, 'bac').ok, true);
  assert.equal(canBeatTienLenCombo(strHeartHigh, strSpade, 'bac').ok, false);

  // Single 2 beats non-2 regardless of suit, but cannot be played as final card
  const single7Spade = classifyTienLenCombo([card(7, 0)], 'bac')!;
  const single2Heart = classifyTienLenCombo([card(15, 3)], 'bac')!;
  assert.equal(canBeatTienLenCombo(single2Heart, single7Spade, 'bac', 2).ok, true);
  assert.equal(canBeatTienLenCombo(single2Heart, single7Spade, 'bac', 0).ok, false);

  // Four-of-a-kind chops single 2 in TLMB
  const fourKind = classifyTienLenCombo([card(6, 0), card(6, 1), card(6, 2), card(6, 3)], 'bac')!;
  assert.equal(canBeatTienLenCombo(fourKind, single2Heart, 'bac', 1).ok, true);
});

test('Full 4-player Tien Len AI simulation completes cleanly with conserved zero-sum scores', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  let state = createInitialTienLenState({
    variant: 'nam',
    players: [
      { name: 'P1', isBot: true },
      { name: 'P2', isBot: true },
      { name: 'P3', isBot: true },
      { name: 'P4', isBot: true },
    ],
    rng,
  });

  let guard = 0;
  while (!state.result && guard < 400) {
    guard += 1;
    const move = chooseTienLenAiMove(state, state.activeSeat, 2);
    if (move.type === 'play') {
      const res = playTienLenCards(state, state.activeSeat, move.cardIds);
      assert.equal(res.ok, true, res.ok ? '' : res.message);
      if (res.ok) state = res.nextState;
    } else {
      const res = passTienLenTurn(state, state.activeSeat);
      assert.equal(res.ok, true, res.ok ? '' : res.message);
      if (res.ok) state = res.nextState;
    }
  }
  assert.ok(state.result, 'Simulated Tien Len game must finish');
  const sumScore = state.players.reduce((s, p) => s + p.score, 0);
  assert.equal(sumScore, 0);
});

test('findLegalTienLenPlays finds 7+ card straights and TLMN highest-suit straight beaters', () => {
  const hand = [
    card(3, 0), card(4, 1), card(5, 2), card(6, 0),
    card(7, 1), card(8, 2), card(9, 3), card(9, 0),
  ];
  const plays = findLegalTienLenPlays(hand, null, 'nam');
  assert.ok(plays.some((c) => c.type === 'straight' && c.length === 7));

  const tableStr = classifyTienLenCombo(
    [card(3, 1), card(4, 1), card(5, 1), card(6, 1), card(7, 1), card(8, 1), card(9, 1)],
    'nam'
  )!;
  const beating = findLegalTienLenPlays(hand, tableStr, 'nam');
  assert.ok(
    beating.some((c) => c.type === 'straight' && c.length === 7 && c.topCard.suit === 3),
    'Must discover the 9♥ top-suit straight variant beating 9♣'
  );
});

test('Tien Len AI Lv2+ blocks a 1-card-left opponent with its highest legal single', () => {
  const state = createInitialTienLenState({
    variant: 'nam',
    players: [
      { name: 'AI', isBot: true },
      { name: 'Danger', isBot: false },
    ],
  });
  state.players[0].hand = [card(6, 0), card(10, 1), card(14, 3)];
  state.players[1].hand = [card(12, 2)]; // 1 card left!
  state.tableCombo = classifyTienLenCombo([card(5, 0)], 'nam');
  state.lastPlayedBy = 1;
  state.activeSeat = 0;
  state.firstTurnRequiresLowestCard = false;

  const move = chooseTienLenAiMove(state, 0, 2);
  assert.equal(move.type, 'play');
  if (move.type === 'play') {
    assert.deepEqual(move.cardIds, ['14-3']);
  }
});
