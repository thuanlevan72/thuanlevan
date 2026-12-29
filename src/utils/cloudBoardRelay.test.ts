import test from 'node:test';
import assert from 'node:assert/strict';
import {
  materializeRelaySnapshot,
  pickQuickMatchRelayRoom,
  type RelayLobbyRecord,
  type RelayRoomStateRecord,
  resolveRelayYourSeat,
} from './cloudBoardRelay.ts';
import { hashRelayPublicId } from './onlineBoardProtocol.ts';
import { OnlineBoardRoomManager } from './onlineBoardRoomManager.ts';

test('OnlineBoardRoomManager exportRelayRoomState hashes public IDs (no secret token leak) and resolveRelayYourSeat identifies roles', () => {
  let now = 1_700_000_000_000;
  const mgr = new OnlineBoardRoomManager({
    now: () => now,
    random: () => 0.1,
    roomCodeLength: 6,
  });

  const created = mgr.createRoom('pl-host', 'Chủ Phòng', {
    gameType: 'xiangqi',
    seatPref: 'first',
    isPublic: true,
    timeControl: 'rapid_10',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const joined = mgr.joinRoom('pl-guest', created.roomCode, 'Khách Đen', {
    expectedGameType: 'xiangqi',
  });
  assert.equal(joined.ok, true);

  const spec = mgr.joinRoom('pl-viewer', created.roomCode, 'Khán Giả', {
    asSpectator: true,
    expectedGameType: 'xiangqi',
  });
  assert.equal(spec.ok, true);

  const exported = mgr.exportRelayRoomState(created.roomCode) as RelayRoomStateRecord;
  assert.ok(exported);
  const serialized = JSON.stringify(exported);
  assert.equal(serialized.includes('pl-host'), false, 'Raw host token must never leak to MQTT relay');
  assert.equal(serialized.includes('pl-guest'), false, 'Raw guest token must never leak to MQTT relay');
  assert.equal(serialized.includes('pl-viewer'), false, 'Raw spectator token must never leak to MQTT relay');

  assert.equal(exported.hostPublicId, hashRelayPublicId('pl-host', created.roomCode));
  assert.equal(exported.seatPublicIds.red, hashRelayPublicId('pl-host', created.roomCode));
  assert.equal(exported.seatPublicIds.black, hashRelayPublicId('pl-guest', created.roomCode));
  assert.equal(resolveRelayYourSeat(exported, 'pl-host'), 'red');
  assert.equal(resolveRelayYourSeat(exported, 'pl-guest'), 'black');
  assert.equal(resolveRelayYourSeat(exported, 'pl-viewer'), 'spectator');
  assert.equal(resolveRelayYourSeat(exported, 'pl-stranger'), null);

  const guestSnap = materializeRelaySnapshot(exported, 'pl-guest', now + 500);
  assert.equal(guestSnap.yourSeat, 'black');
  assert.equal(guestSnap.status, 'playing');
  assert.equal(guestSnap.players.red?.name, 'Chủ Phòng');
  assert.equal(guestSnap.players.black?.name, 'Khách Đen');
});

test('pickQuickMatchRelayRoom skips stale, self-hosted, and wrong-game rooms while preferring matching timeControl', () => {
  const now = 2_000_000_000_000;
  const rooms: RelayLobbyRecord[] = [
    {
      roomCode: 'STALE1',
      gameType: 'chess',
      hostName: 'Old',
      status: 'waiting',
      isPublic: true,
      timeControl: 'blitz_5',
      playerCount: 1,
      spectatorCount: 0,
      openSeat: 'black',
      createdAt: now - 200_000,
      hostPublicId: hashRelayPublicId('pl-other1', 'lobby'),
      heartbeatAt: now - 150_000,
    },
    {
      roomCode: 'MYOWN1',
      gameType: 'chess',
      hostName: 'Self',
      status: 'waiting',
      isPublic: true,
      timeControl: 'blitz_5',
      playerCount: 1,
      spectatorCount: 0,
      openSeat: 'black',
      createdAt: now - 10_000,
      hostPublicId: hashRelayPublicId('pl-me', 'lobby'),
      heartbeatAt: now - 2_000,
    },
    {
      roomCode: 'OTHER1',
      gameType: 'chess',
      hostName: 'A',
      status: 'waiting',
      isPublic: true,
      timeControl: 'untimed',
      playerCount: 1,
      spectatorCount: 0,
      openSeat: 'black',
      createdAt: now - 8_000,
      hostPublicId: hashRelayPublicId('pl-a', 'lobby'),
      heartbeatAt: now - 2_000,
    },
    {
      roomCode: 'MATCH1',
      gameType: 'chess',
      hostName: 'B',
      status: 'waiting',
      isPublic: true,
      timeControl: 'blitz_5',
      playerCount: 1,
      spectatorCount: 0,
      openSeat: 'white',
      createdAt: now - 5_000,
      hostPublicId: hashRelayPublicId('pl-b', 'lobby'),
      heartbeatAt: now - 1_000,
    },
  ];

  const picked = pickQuickMatchRelayRoom(rooms, 'chess', 'blitz_5', 'pl-me', now);
  assert.equal(picked?.roomCode, 'MATCH1');

  const fallback = pickQuickMatchRelayRoom(rooms, 'chess', 'rapid_15', 'pl-me', now);
  assert.equal(fallback?.roomCode, 'OTHER1');
});

test('exportSingleRoomState preserves only requested active room for CloudBoardRelay host storage recovery', () => {
  let now = 3_000_000_000_000;
  const mgr1 = new OnlineBoardRoomManager({ now: () => now, random: () => 0.35 });
  const r = mgr1.createRoom('host-1', 'Kỳ Thủ A', {
    gameType: 'chess',
    seatPref: 'first',
    isPublic: true,
    timeControl: 'blitz_5',
  });
  assert.equal(r.ok, true);
  if (!r.ok) return;

  assert.equal(mgr1.joinRoom('guest-1', r.roomCode, 'Kỳ Thủ B').ok, true);
  now += 2_000;
  assert.equal(mgr1.submitMove('host-1', r.roomCode, { row: 6, col: 3 }, { row: 4, col: 3 }).ok, true);

  const singleState = mgr1.exportSingleRoomState(r.roomCode);
  assert.ok(singleState);
  assert.equal(singleState?.status, 'playing');

  const mgr2 = new OnlineBoardRoomManager({ now: () => now + 4_000 });
  assert.equal(mgr2.importPersistedState([singleState!], { markDisconnectedOnBoot: false }), 1);
  const restored = mgr2.getSnapshotForToken(r.roomCode, 'host-1');
  assert.equal(restored?.status, 'playing');
  assert.equal(restored?.chess?.moveHistory.length, 1);
  assert.equal(restored?.chess?.lastMove?.notation, 'd4');
});

