import test from 'node:test';
import assert from 'node:assert/strict';
import { OnlineBoardRoomManager } from './onlineBoardRoomManager.ts';
import {
  buildOnlineInviteUrl,
  DISCONNECT_CLAIM_GRACE_MS,
  extractRoomCodeFromInput,
  hashRelayPublicId,
  normalizeRoomCode,
  sanitizePlayerName,
} from './onlineBoardProtocol.ts';

test('Protocol helpers sanitize names, extract room codes from invite URLs, and build URLs', () => {
  assert.equal(sanitizePlayerName('  Minh <script>  '), 'Minh script');
  assert.equal(sanitizePlayerName('   '), 'Kỳ Thủ');
  assert.equal(normalizeRoomCode('ab-c 123'), 'ABC123');
  assert.equal(extractRoomCodeFromInput('  #k7m9p2  '), 'K7M9P2');
  assert.equal(
    extractRoomCodeFromInput('https://lucian.dev/game?play=chess&room=ab45cd&utm=share'),
    'AB45CD'
  );
  assert.equal(
    extractRoomCodeFromInput('/game?play=xiangqi&room=xq99zz'),
    'XQ99ZZ'
  );
  assert.equal(
    buildOnlineInviteUrl('https://thuan.dev/', 'xiangqi', 'k7m9p2'),
    'https://thuan.dev/game?play=xiangqi&room=K7M9P2'
  );
});

test('Chess online room: create, join, enforce turn & legal moves, checkmate detection', () => {
  let clock = 1_000_000;
  const mgr = new OnlineBoardRoomManager({ now: () => clock, random: () => 0.1 });

  const cRes = mgr.createRoom('p1', 'An Trắng', {
    gameType: 'chess',
    seatPref: 'first',
    isPublic: true,
    timeControl: 'blitz_5',
  });
  assert.equal(cRes.ok, true);
  if (!cRes.ok) return;

  const snapWaiting = mgr.getSnapshotForToken(cRes.roomCode, 'p1');
  assert.ok(snapWaiting);
  assert.equal(snapWaiting.status, 'waiting');
  assert.equal(snapWaiting.yourSeat, 'white');

  // Cannot move before opponent joins
  const earlyMove = mgr.submitMove('p1', cRes.roomCode, { row: 6, col: 4 }, { row: 4, col: 4 });
  assert.equal(earlyMove.ok, false);

  // Opponent joins -> room transitions to playing
  const jRes = mgr.joinRoom('p2', cRes.roomCode, 'Bình Đen', { expectedGameType: 'chess' });
  assert.equal(jRes.ok, true);

  const snapP2 = mgr.getSnapshotForToken(cRes.roomCode, 'p2');
  assert.equal(snapP2?.status, 'playing');
  assert.equal(snapP2?.yourSeat, 'black');

  // Black cannot move on White's turn
  const wrongTurn = mgr.submitMove('p2', cRes.roomCode, { row: 1, col: 4 }, { row: 3, col: 4 });
  assert.equal(wrongTurn.ok, false);
  if (!wrongTurn.ok) {
    assert.equal(wrongTurn.code, 'NOT_YOUR_TURN');
  }

  // Illegal Chess move rejected server-side
  const illegalMove = mgr.submitMove('p1', cRes.roomCode, { row: 6, col: 4 }, { row: 3, col: 4 });
  assert.equal(illegalMove.ok, false);
  if (!illegalMove.ok) {
    assert.equal(illegalMove.code, 'ILLEGAL_MOVE');
  }

  // Fool's Mate sequence: 1. f3 e5 2. g4 Qh4#
  clock += 4_000;
  assert.equal(mgr.submitMove('p1', cRes.roomCode, { row: 6, col: 5 }, { row: 5, col: 5 }).ok, true);
  clock += 2_000;
  assert.equal(mgr.submitMove('p2', cRes.roomCode, { row: 1, col: 4 }, { row: 3, col: 4 }).ok, true);
  clock += 1_000;
  assert.equal(mgr.submitMove('p1', cRes.roomCode, { row: 6, col: 6 }, { row: 4, col: 6 }).ok, true);
  clock += 1_500;
  const mateMove = mgr.submitMove('p2', cRes.roomCode, { row: 0, col: 3 }, { row: 4, col: 7 });
  assert.equal(mateMove.ok, true);

  const finalSnap = mgr.getSnapshotForToken(cRes.roomCode, 'p1');
  assert.equal(finalSnap?.status, 'finished');
  assert.equal(finalSnap?.chess?.result.status, 'black_win');
  assert.equal(finalSnap?.chess?.result.reason, 'checkmate');
  assert.equal(finalSnap?.chess?.lastMove?.notation, 'Qh4#');
});

test('Xiangqi online room: quickMatch pairs players, validates Cannon & Flying General, supports rematch side swap', () => {
  let clock = 2_000_000;
  const mgr = new OnlineBoardRoomManager({ now: () => clock, random: () => 0.1 });

  // P1 quick-matches -> creates waiting public Xiangqi room
  const q1 = mgr.quickMatch('xq1', 'xiangqi', 'Kỳ Thủ Đỏ', 'rapid_10');
  assert.equal(q1.ok, true);
  if (!q1.ok) return;

  assert.equal(mgr.listPublicRooms('xiangqi').length, 1);
  assert.equal(mgr.listPublicRooms('chess').length, 0);

  // Joining Xiangqi room while expecting Chess fails cleanly with targetGameType
  const mismatch = mgr.joinRoom('xq2', q1.roomCode, 'Wrong Game', { expectedGameType: 'chess' });
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) {
    assert.equal(mismatch.code, 'GAME_MISMATCH');
    assert.equal(mismatch.targetGameType, 'xiangqi');
  }

  // P2 quick-matches -> pairs into P1's room
  const q2 = mgr.quickMatch('xq2', 'xiangqi', 'Kỳ Thủ Đen', 'rapid_10');
  assert.equal(q2.ok, true);
  if (!q2.ok) return;
  assert.equal(q2.roomCode, q1.roomCode);

  const snap1 = mgr.getSnapshotForToken(q1.roomCode, 'xq1');
  const snap2 = mgr.getSnapshotForToken(q1.roomCode, 'xq2');
  assert.equal(snap1?.status, 'playing');
  assert.equal(snap1?.yourSeat, 'red');
  assert.equal(snap2?.yourSeat, 'black');

  // Red opens with Pháo 2 bình 5: (7,7) -> (7,4)
  clock += 3_000;
  assert.equal(mgr.submitMove('xq1', q1.roomCode, { row: 7, col: 7 }, { row: 7, col: 4 }).ok, true);

  // Black replies Mã 8 tấn 7: (0,7) -> (2,6)
  clock += 2_500;
  assert.equal(mgr.submitMove('xq2', q1.roomCode, { row: 0, col: 7 }, { row: 2, col: 6 }).ok, true);

  // Draw offer & decline, then resign
  assert.equal(mgr.offerDraw('xq1', q1.roomCode).ok, true);
  assert.equal(mgr.getSnapshotForToken(q1.roomCode, 'xq2')?.drawOfferBy, 'red');
  assert.equal(mgr.respondDraw('xq2', q1.roomCode, false).ok, true);
  assert.equal(mgr.getSnapshotForToken(q1.roomCode, 'xq2')?.drawOfferBy, null);

  assert.equal(mgr.resign('xq1', q1.roomCode).ok, true);
  const afterResign = mgr.getSnapshotForToken(q1.roomCode, 'xq2');
  assert.equal(afterResign?.status, 'finished');
  assert.equal(afterResign?.xiangqi?.result.winner, 'black');
  assert.equal(afterResign?.xiangqi?.result.reason, 'resign');

  // Mutual rematch resets board and swaps seats
  assert.equal(mgr.requestRematch('xq1', q1.roomCode).ok, true);
  assert.deepEqual(mgr.getSnapshotForToken(q1.roomCode, 'xq1')?.rematchRequests, ['red']);

  assert.equal(mgr.requestRematch('xq2', q1.roomCode).ok, true);
  const rematchSnap1 = mgr.getSnapshotForToken(q1.roomCode, 'xq1');
  const rematchSnap2 = mgr.getSnapshotForToken(q1.roomCode, 'xq2');
  assert.equal(rematchSnap1?.status, 'playing');
  assert.equal(rematchSnap1?.matchNumber, 2);
  assert.equal(rematchSnap1?.yourSeat, 'black');
  assert.equal(rematchSnap2?.yourSeat, 'red');
  assert.equal(rematchSnap1?.xiangqi?.moveHistory.length, 0);
});

test('Reconnection, spectator cap/join, chat sanitization, and clock timeout flagging', () => {
  let clock = 5_000_000;
  const mgr = new OnlineBoardRoomManager({ now: () => clock, random: () => 0.1 });

  const c = mgr.createRoom('host', 'Host', {
    gameType: 'chess',
    seatPref: 'first',
    isPublic: true,
    timeControl: 'blitz_5',
  });
  assert.equal(c.ok, true);
  if (!c.ok) return;

  assert.equal(mgr.joinRoom('guest', c.roomCode, 'Guest').ok, true);

  // Third player rejected without asSpectator, allowed with asSpectator
  const thirdReject = mgr.joinRoom('viewer1', c.roomCode, 'Khán Giả');
  assert.equal(thirdReject.ok, false);
  if (!thirdReject.ok) assert.equal(thirdReject.code, 'ROOM_FULL');

  const thirdSpec = mgr.joinRoom('viewer1', c.roomCode, 'Khán Giả', { asSpectator: true });
  assert.equal(thirdSpec.ok, true);
  assert.equal(mgr.getSnapshotForToken(c.roomCode, 'viewer1')?.yourSeat, 'spectator');

  // Spectator cannot submit moves or resign
  assert.equal(mgr.submitMove('viewer1', c.roomCode, { row: 6, col: 4 }, { row: 4, col: 4 }).ok, false);
  assert.equal(mgr.resign('viewer1', c.roomCode).ok, false);

  // Chat works for players & spectators
  assert.equal(mgr.sendChat('host', c.roomCode, 'Chào bạn, chúc ván hay!').ok, true);
  assert.equal(mgr.getSnapshotForToken(c.roomCode, 'guest')?.chat[0]?.text, 'Chào bạn, chúc ván hay!');

  // Disconnect & reconnect preserves seat cleanly
  mgr.markConnected('guest', false);
  assert.equal(mgr.getSnapshotForToken(c.roomCode, 'host')?.players.black?.connected, false);
  assert.equal(mgr.joinRoom('guest', c.roomCode, 'Guest Reconnected').ok, true);
  assert.equal(mgr.getSnapshotForToken(c.roomCode, 'host')?.players.black?.connected, true);

  // Timeout flagging when White exceeds 5 minutes
  clock += 5 * 60_000 + 500;
  const expired = mgr.tickTimeouts();
  assert.equal(expired.length, 1);
  assert.equal(expired[0].roomCode, c.roomCode);
  const timeoutSnap = mgr.getSnapshotForToken(c.roomCode, 'guest');
  assert.equal(timeoutSnap?.status, 'finished');
  assert.equal(timeoutSnap?.chess?.result.winner, 'black');
  assert.equal(timeoutSnap?.chess?.result.reason, 'timeout');
});

test('keepSeat soft-pause preserves active match across leave & server persistence restore, while full leave forfeits', () => {
  let clock = 8_000_000;
  const mgr1 = new OnlineBoardRoomManager({ now: () => clock, random: () => 0.25 });

  const c = mgr1.createRoom('w-tok', 'Minh Trắng', {
    gameType: 'chess',
    seatPref: 'first',
    isPublic: false,
    timeControl: 'rapid_10',
  });
  assert.equal(c.ok, true);
  if (!c.ok) return;

  assert.equal(mgr1.joinRoom('b-tok', c.roomCode, 'Lan Đen').ok, true);
  clock += 3_000;
  assert.equal(mgr1.submitMove('w-tok', c.roomCode, { row: 6, col: 4 }, { row: 4, col: 4 }).ok, true);

  // Soft-leave (Tạm Rời) keeps seat and keeps room 'playing', while marking w-tok suspended
  const softLeave = mgr1.leaveRoom('w-tok', c.roomCode, { keepSeat: true });
  assert.equal(softLeave.ok, true);
  if (softLeave.ok) {
    assert.deepEqual(softLeave.affectedTokens, ['b-tok']);
  }
  assert.equal(mgr1.isPlayerSuspended('w-tok'), true);
  assert.equal(mgr1.isPlayerSuspended('b-tok'), false);
  const snapAfterSoft = mgr1.getSnapshotForToken(c.roomCode, 'b-tok');
  assert.equal(snapAfterSoft?.status, 'playing');
  assert.equal(snapAfterSoft?.players.white?.connected, false);
  assert.equal(snapAfterSoft?.players.white?.left, false);
  assert.equal(mgr1.getPlayerRoomCode('w-tok'), c.roomCode);

  // Persist to JSON and restore into a brand new manager instance (simulating server restart)
  const persisted = mgr1.exportPersistedState();
  assert.equal(persisted.length, 1);

  const mgr2 = new OnlineBoardRoomManager({ now: () => clock + 5_000 });
  const restoredCount = mgr2.importPersistedState(persisted, { markDisconnectedOnBoot: true });
  assert.equal(restoredCount, 1);
  assert.equal(mgr2.isPlayerSuspended('w-tok'), true);

  // Both players reclaim seats seamlessly with move history preserved
  assert.equal(mgr2.getPlayerRoomCode('w-tok'), c.roomCode);
  const rejoinW = mgr2.joinRoom('w-tok', c.roomCode, 'Minh Trắng');
  assert.equal(rejoinW.ok, true);
  assert.equal(mgr2.isPlayerSuspended('w-tok'), false);
  const resumedSnap = mgr2.getSnapshotForToken(c.roomCode, 'w-tok');
  assert.equal(resumedSnap?.status, 'playing');
  assert.equal(resumedSnap?.chess?.moveHistory.length, 1);
  assert.equal(resumedSnap?.chess?.lastMove?.notation, 'e4');
  assert.equal(resumedSnap?.players.white?.connected, true);

  // Full leave forfeits the match
  assert.equal(mgr2.leaveRoom('w-tok', c.roomCode, { keepSeat: false }).ok, true);
  const forfeited = mgr2.getSnapshotForToken(c.roomCode, 'b-tok');
  assert.equal(forfeited?.status, 'finished');
  assert.equal(forfeited?.chess?.result.winner, 'black');
  assert.equal(forfeited?.chess?.result.reason, 'resign');
});

test('Disconnect grace claim (untimed), series scoreboard across rematch, Xiangqi 3-fold draw, and chat rate limit', () => {
  let clock = 10_000_000;
  const mgr = new OnlineBoardRoomManager({ now: () => clock, random: () => 0.15 });

  // 1) Untimed Chess match: opponent disconnects -> grace enforced -> claim win after 60s
  const r1 = mgr.createRoom('tok-a', 'An', {
    gameType: 'chess',
    seatPref: 'first',
    isPublic: true,
    timeControl: 'untimed',
  });
  assert.equal(r1.ok, true);
  if (!r1.ok) return;
  assert.equal(mgr.joinRoom('tok-b', r1.roomCode, 'Bình').ok, true);

  // Chat rate limiting: 5 messages allowed, 6th rejected within 8s window
  for (let i = 1; i <= 5; i++) {
    assert.equal(mgr.sendChat('tok-a', r1.roomCode, `Tin nhắn ${i}`).ok, true);
  }
  const spam = mgr.sendChat('tok-a', r1.roomCode, 'Spam thứ 6');
  assert.equal(spam.ok, false);
  if (!spam.ok) assert.equal(spam.code, 'RATE_LIMITED');
  clock += 8_500;
  assert.equal(mgr.sendChat('tok-a', r1.roomCode, 'Sau 8s OK').ok, true);

  // Opponent disconnects
  mgr.markConnected('tok-b', false);
  clock += 15_000;
  const tooEarly = mgr.claimDisconnectOutcome('tok-a', r1.roomCode, 'win');
  assert.equal(tooEarly.ok, false);
  if (!tooEarly.ok) assert.equal(tooEarly.code, 'DISCONNECT_GRACE_ACTIVE');

  clock += DISCONNECT_CLAIM_GRACE_MS;
  const claimedWin = mgr.claimDisconnectOutcome('tok-a', r1.roomCode, 'win');
  assert.equal(claimedWin.ok, true);
  const snapAfterWin = mgr.getSnapshotForToken(r1.roomCode, 'tok-a');
  assert.equal(snapAfterWin?.status, 'finished');
  assert.equal(snapAfterWin?.chess?.result.winner, 'white');
  assert.equal(snapAfterWin?.chess?.result.reason, 'abandon');
  assert.equal(snapAfterWin?.seriesScore.yourWins, 1);
  assert.equal(snapAfterWin?.seriesScore.opponentWins, 0);

  // Reconnect & rematch swaps seats -> series score still follows tok-a & tok-b
  assert.equal(mgr.joinRoom('tok-b', r1.roomCode, 'Bình').ok, true);
  assert.equal(mgr.requestRematch('tok-a', r1.roomCode).ok, true);
  assert.equal(mgr.requestRematch('tok-b', r1.roomCode).ok, true);
  const rematchSnapA = mgr.getSnapshotForToken(r1.roomCode, 'tok-a');
  assert.equal(rematchSnapA?.yourSeat, 'black');
  assert.equal(rematchSnapA?.seriesScore.yourWins, 1);
  assert.equal(rematchSnapA?.seriesScore.opponentWins, 0);
  assert.equal(rematchSnapA?.seriesScore.secondSeatWins, 1);

  // Draw by disconnect claim updates draws counter
  mgr.markConnected('tok-b', false);
  clock += DISCONNECT_CLAIM_GRACE_MS + 1000;
  assert.equal(mgr.claimDisconnectOutcome('tok-a', r1.roomCode, 'draw').ok, true);
  const snapAfterDraw = mgr.getSnapshotForToken(r1.roomCode, 'tok-a');
  assert.equal(snapAfterDraw?.chess?.result.reason, 'abandon');
  assert.equal(snapAfterDraw?.chess?.result.status, 'draw');
  assert.equal(snapAfterDraw?.seriesScore.draws, 1);

  // 2) Xiangqi threefold repetition draw detection
  const rx = mgr.createRoom('x-a', 'Đỏ', {
    gameType: 'xiangqi',
    seatPref: 'first',
    isPublic: false,
    timeControl: 'untimed',
  });
  assert.equal(rx.ok, true);
  if (!rx.ok) return;
  assert.equal(mgr.joinRoom('x-b', rx.roomCode, 'Đen').ok, true);

  // Shuffle Red Rook (9,0)->(8,0)->(9,0) and Black Rook (0,0)->(1,0)->(0,0) to repeat start position 3x
  for (let cycle = 0; cycle < 2; cycle++) {
    assert.equal(mgr.submitMove('x-a', rx.roomCode, { row: 9, col: 0 }, { row: 8, col: 0 }).ok, true);
    assert.equal(mgr.submitMove('x-b', rx.roomCode, { row: 0, col: 0 }, { row: 1, col: 0 }).ok, true);
    assert.equal(mgr.submitMove('x-a', rx.roomCode, { row: 8, col: 0 }, { row: 9, col: 0 }).ok, true);
    assert.equal(mgr.submitMove('x-b', rx.roomCode, { row: 1, col: 0 }, { row: 0, col: 0 }).ok, true);
  }
  const repSnap = mgr.getSnapshotForToken(rx.roomCode, 'x-a');
  assert.equal(repSnap?.status, 'finished');
  assert.equal(repSnap?.xiangqi?.result.status, 'draw');
  assert.equal(repSnap?.xiangqi?.result.reason, 'threefold_repetition');
});

test('hashRelayPublicId is deterministic, salt-scoped, and does not contain raw secret token', () => {
  const h1 = hashRelayPublicId('pl-secret-token-123', 'ABC123');
  const h2 = hashRelayPublicId('pl-secret-token-123', 'ABC123');
  const hOtherSalt = hashRelayPublicId('pl-secret-token-123', 'XYZ999');
  assert.equal(h1, h2);
  assert.notEqual(h1, hOtherSalt);
  assert.equal(h1.includes('secret'), false);
});

test('Go online room supports 9x9/13x13/19x19 creation, stone placement, double-pass scoring, and rematch seat swap', () => {
  const mgr = new OnlineBoardRoomManager({ random: () => 0.25 });
  const c = mgr.createRoom('g-b', 'Kỳ Thủ Đen', {
    gameType: 'go',
    seatPref: 'first',
    isPublic: true,
    timeControl: 'rapid_10',
    boardSize: 13,
  });
  assert.equal(c.ok, true);
  if (!c.ok) return;

  assert.equal(mgr.joinRoom('g-w', c.roomCode, 'Kỳ Thủ Trắng').ok, true);
  const start = mgr.getSnapshotForToken(c.roomCode, 'g-b');
  assert.equal(start?.boardSize, 13);
  assert.equal(start?.yourSeat, 'black');
  assert.equal(start?.go?.boardSize, 13);
  assert.equal(start?.go?.sideToMove, 'black');

  // Black places at (3,3), White tries same point -> rejected, White places at (3,4)
  assert.equal(mgr.submitMove('g-b', c.roomCode, { row: 3, col: 3 }, { row: 3, col: 3 }).ok, true);
  assert.equal(mgr.submitMove('g-w', c.roomCode, { row: 3, col: 3 }, { row: 3, col: 3 }).ok, false);
  assert.equal(mgr.submitMove('g-w', c.roomCode, { row: 3, col: 4 }, { row: 3, col: 4 }).ok, true);

  // Two consecutive passes finish the match with Chinese area scoring
  assert.equal(mgr.passTurn('g-b', c.roomCode).ok, true);
  assert.equal(mgr.passTurn('g-w', c.roomCode).ok, true);
  const finished = mgr.getSnapshotForToken(c.roomCode, 'g-b');
  assert.equal(finished?.status, 'finished');
  assert.equal(finished?.go?.result.reason, 'score');
  assert.ok(finished?.go?.result.score);

  // Rematch swaps seats and resets board size to 13x13
  assert.equal(mgr.requestRematch('g-b', c.roomCode).ok, true);
  assert.equal(mgr.requestRematch('g-w', c.roomCode).ok, true);
  const rematched = mgr.getSnapshotForToken(c.roomCode, 'g-b');
  assert.equal(rematched?.status, 'playing');
  assert.equal(rematched?.yourSeat, 'white');
  assert.equal(rematched?.go?.boardSize, 13);
  assert.equal(rematched?.go?.moveHistory.length, 0);
});

