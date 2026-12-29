import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canDiscardPhomCard,
  canEatPhomDiscard,
  choosePhomAiAction,
  createInitialPhomState,
  discardPhomCard,
  drawPhomFromDeck,
  eatPhomDiscard,
  finishPhomMeldSendPhase,
  isValidPhomMeld,
  sendPhomCardToMeld,
  solveOptimalPhomMelds,
} from './phomEngine.ts';
import type { PlayingCard } from './tienLenEngine.ts';

const card = (rank: PlayingCard['rank'], suit: PlayingCard['suit']): PlayingCard => ({
  id: `${rank}-${suit}`,
  rank,
  suit,
});

test('Phom validates sets, A-2-3 runs, and solves optimal melds respecting locked eaten cards', () => {
  assert.equal(isValidPhomMeld([card(14, 0), card(15, 0), card(3, 0)]).valid, true); // A-2-3♠
  assert.equal(isValidPhomMeld([card(7, 0), card(7, 1), card(7, 2)]).valid, true); // Sáp 7
  assert.equal(isValidPhomMeld([card(12, 0), card(13, 0), card(14, 0)]).valid, false); // No Q-K-A

  const hand = [
    card(14, 0), card(15, 0), card(3, 0), // A-2-3♠ (6 pts)
    card(9, 0), card(9, 1), card(9, 2),   // Sáp 9 (27 pts)
    card(13, 3),                          // Deadwood K♥ (13 pts)
  ];
  const plan = solveOptimalPhomMelds(hand, ['14-0']);
  assert.equal(plan.allLockedSatisfied, true);
  assert.equal(plan.melds.length, 2);
  assert.equal(plan.deadwoodPoints, 13);
});

test('Phom enforces eating rules and protects locked eaten cards from being discarded', () => {
  const state = createInitialPhomState({
    players: [
      { name: 'A', isBot: false },
      { name: 'B', isBot: false },
    ],
  });
  state.players[0].hand = [card(10, 0)];
  state.players[0].discards = [card(7, 2)];
  state.players[1].hand = [card(7, 0), card(7, 1), card(13, 3)];
  state.activeSeat = 1;
  state.lastDiscardBy = 0;
  state.phase = 'draw_or_eat';

  const eatable = canEatPhomDiscard(state, 1);
  assert.equal(eatable?.id, '7-2');
  const ate = eatPhomDiscard(state, 1);
  assert.equal(ate.ok, true);
  if (!ate.ok) return;

  // Cannot discard the locked eaten card 7♦ (if it didn't instant-Ù)
  if (!ate.nextState.result) {
    assert.equal(canDiscardPhomCard(ate.nextState, 1, '7-2'), false);
    assert.equal(canDiscardPhomCard(ate.nextState, 1, '13-3'), true);
  }
});

test('Full 4-player Phom AI simulation finishes cleanly within 4 rounds with zero-sum scoring', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  let state = createInitialPhomState({
    players: [
      { name: 'Bắc', isBot: true },
      { name: 'Nam', isBot: true },
      { name: 'Đông', isBot: true },
      { name: 'Tây', isBot: true },
    ],
    rng,
  });

  let guard = 0;
  while (!state.result && guard < 120) {
    guard += 1;
    const action = choosePhomAiAction(state, state.activeSeat);
    if (action.type === 'eat') {
      const r = eatPhomDiscard(state, state.activeSeat);
      assert.equal(r.ok, true);
      if (r.ok) state = r.nextState;
    } else if (action.type === 'draw') {
      const r = drawPhomFromDeck(state, state.activeSeat);
      assert.equal(r.ok, true);
      if (r.ok) state = r.nextState;
    } else if (action.type === 'send') {
      const r = sendPhomCardToMeld(
        state,
        state.activeSeat,
        action.cardId,
        action.targetSeat,
        action.targetMeldIndex
      );
      assert.equal(r.ok, true);
      if (r.ok) state = r.nextState;
    } else if (action.type === 'finish_send') {
      const r = finishPhomMeldSendPhase(state, state.activeSeat);
      assert.equal(r.ok, true);
      if (r.ok) state = r.nextState;
    } else {
      const r = discardPhomCard(state, state.activeSeat, action.cardId);
      assert.equal(r.ok, true);
      if (r.ok) state = r.nextState;
    }
  }

  assert.ok(state.result, 'Simulated Phom match must complete');
  const sum = state.players.reduce((s, p) => s + p.score, 0);
  assert.equal(sum, 0);
});

test('Phom triggers 9-card U immediately after discarding the 10th junk card', () => {
  const state = createInitialPhomState({
    players: [
      { name: 'Player 1', isBot: false },
      { name: 'Player 2', isBot: false },
    ],
  });
  state.players[0].hand = [
    card(14, 0), card(15, 0), card(3, 0),
    card(6, 0), card(6, 1), card(6, 2),
    card(10, 1), card(10, 2), card(10, 3),
    card(13, 3), // junk 10th card
  ];
  state.players[0].discardCount = 1;
  state.activeSeat = 0;
  state.phase = 'discard';

  const res = discardPhomCard(state, 0, '13-3');
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.nextState.phase, 'finished');
  assert.equal(res.nextState.result?.reason, 'u');
  assert.equal(res.nextState.result?.winnerSeat, 0);
});

test('Phom AI Lv3 preserves pairs (ca) instead of blindly dumping paired King over isolated Queen', () => {
  const state = createInitialPhomState({
    players: [
      { name: 'Bot', isBot: true },
      { name: 'Opp', isBot: true },
    ],
  });
  state.players[0].hand = [
    card(13, 0), card(13, 1), // Pair of Kings (keep!)
    card(12, 2),              // Isolated Queen (discard!)
    card(3, 0), card(5, 1), card(7, 2), card(9, 3),
  ];
  state.activeSeat = 0;
  state.phase = 'discard';

  const lv1 = choosePhomAiAction(state, 0, 1);
  assert.equal(lv1.type, 'discard');
  if (lv1.type === 'discard') {
    assert.ok(lv1.cardId.startsWith('13-'), 'Lv1 dumps highest deadwood K');
  }

  const lv3 = choosePhomAiAction(state, 0, 3);
  assert.equal(lv3.type, 'discard');
  if (lv3.type === 'discard') {
    assert.equal(lv3.cardId, '12-2', 'Lv3 preserves pair of Kings and discards isolated Q');
  }
});
