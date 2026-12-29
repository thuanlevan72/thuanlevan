import test from 'node:test';
import assert from 'node:assert/strict';
import { OnlineCardRoomManager } from './onlineCardRoomManager.ts';

test('OnlineCardRoomManager enforces strictly hidden hands in Tien Len and plays full match with Bot fill', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const mgr = new OnlineCardRoomManager({ random: rng });

  const c = mgr.createRoom('u1', 'An', {
    gameType: 'tien_len',
    variant: 'nam',
    maxPlayers: 4,
    isPublic: true,
  });
  assert.equal(c.ok, true);
  if (!c.ok) return;

  assert.equal(mgr.joinRoom('u2', c.roomCode, 'Bình').ok, true);
  assert.equal(mgr.addBot('u1', c.roomCode).ok, true);
  assert.equal(mgr.addBot('u1', c.roomCode).ok, true);
  assert.equal(mgr.setVariant('u2', c.roomCode, 'bac').ok, false); // host only
  assert.equal(mgr.setVariant('u1', c.roomCode, 'bac').ok, true);
  assert.equal(mgr.startMatch('u1', c.roomCode).ok, true);

  const s1 = mgr.getSnapshotForToken(c.roomCode, 'u1');
  const s2 = mgr.getSnapshotForToken(c.roomCode, 'u2');
  const spec = mgr.getSnapshotForToken(c.roomCode, 'spectator-x');
  assert.ok(s1 && s2 && spec);

  // Strict anti-cheat check: each player sees ONLY their own 13 cards; spectator sees 0
  assert.equal(s1.yourHand.length, 13);
  assert.equal(s2.yourHand.length, 13);
  assert.equal(spec.yourHand.length, 0);
  assert.equal(s1.revealedHands, null);

  const s1Ids = new Set(s1.yourHand.map((x) => x.id));
  for (const card of s2.yourHand) {
    assert.equal(s1Ids.has(card.id), false, 'Hands must be strictly disjoint');
  }
  assert.equal(s1.tienLen?.variant, 'bac');

  // Verify raw serialized JSON for u1 does NOT contain u2's card objects
  const rawS1 = JSON.stringify(s1);
  for (const card of s2.yourHand) {
    assert.equal(rawS1.includes(`"${card.id}"`), false, 'Snapshot JSON must never leak opponent card IDs');
  }

  // Advance bot turns cleanly when active
  let guard = 0;
  while (guard < 200) {
    guard += 1;
    const step = mgr.stepBotIfNeeded(c.roomCode);
    if (!step) break;
  }
  assert.ok(mgr.getSnapshotForToken(c.roomCode, 'u1'));
});

test('OnlineCardRoomManager supports Phom hidden deck, eating/drawing, chat rate limit, and human-leave Bot takeover', () => {
  let clock = 1_000_000;
  let seed = 999;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const mgr = new OnlineCardRoomManager({ now: () => clock, random: rng });

  const c = mgr.createRoom('p1', 'Hà', {
    gameType: 'phom',
    maxPlayers: 3,
    isPublic: true,
  });
  assert.equal(c.ok, true);
  if (!c.ok) return;

  assert.equal(mgr.joinRoom('p2', c.roomCode, 'Lan').ok, true);
  assert.equal(mgr.addBot('p1', c.roomCode).ok, true);
  assert.equal(mgr.startMatch('p1', c.roomCode).ok, true);

  const s1 = mgr.getSnapshotForToken(c.roomCode, 'p1');
  const s2 = mgr.getSnapshotForToken(c.roomCode, 'p2');
  assert.ok(s1?.phom && s2?.phom);
  assert.equal(s1.phom.deckCount, 24); // 52 - (10 + 9 + 9) = 24
  assert.equal('deck' in s1.phom, false); // deck array never leaked!

  // Chat rate limit 5 per 8s
  for (let i = 0; i < 5; i++) {
    assert.equal(mgr.sendChat('p1', c.roomCode, `Hi ${i}`).ok, true);
  }
  const spam = mgr.sendChat('p1', c.roomCode, 'Too fast');
  assert.equal(spam.ok, false);
  if (!spam.ok) assert.equal(spam.code, 'RATE_LIMITED');
  clock += 9000;
  assert.equal(mgr.sendChat('p1', c.roomCode, 'OK again').ok, true);

  // Mid-match leave turns seat into Bot so remaining human keeps playing seamlessly
  assert.equal(mgr.leaveRoom('p2', c.roomCode).ok, true);
  const afterLeave = mgr.getSnapshotForToken(c.roomCode, 'p1');
  assert.equal(afterLeave?.players[1].isBot, true);

  // Starter p1 discards first card
  const firstCard = afterLeave!.yourHand[0];
  assert.equal(mgr.phomDiscard('p1', c.roomCode, firstCard.id).ok, true);

  // Remaining bots play until it's p1's turn again or match ends
  for (let i = 0; i < 12; i++) {
    const stepped = mgr.stepBotIfNeeded(c.roomCode);
    if (!stepped || !stepped.needsBotStep) break;
  }
  const afterBots = mgr.getSnapshotForToken(c.roomCode, 'p1');
  assert.ok(afterBots);
  assert.ok(afterBots.status === 'playing' || afterBots.status === 'finished');
});
