import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialGoState,
  estimateLiveTerritory,
  executeGoMove,
  executeGoPass,
  findAtariGroups,
  findBestGoMove,
  formatGoCoord,
  getGroupAndLiberties,
  isLegalGoMove,
  scoreGoBoard,
} from './goEngine.ts';

test('Go engine captures surrounded stones, forbids suicide, and enforces Ko rule', () => {
  let state = createInitialGoState(9, 6.5);

  // Surround a White stone at (1,1) with Black stones on (0,1), (1,0), (1,2), then capture at (2,1)
  state.board[1][1] = 'white';
  state.board[0][1] = 'black';
  state.board[1][0] = 'black';
  state.board[1][2] = 'black';

  assert.equal(getGroupAndLiberties(state.board, 1, 1).liberties.length, 1);
  const capMove = executeGoMove(state, 2, 1);
  assert.ok(capMove);
  assert.equal(capMove.move.captures.length, 1);
  assert.equal(capMove.nextState.board[1][1], null);
  assert.equal(capMove.nextState.capturesByBlack, 1);
  assert.equal(formatGoCoord(0, 0, 9), 'A9');

  // Test suicide forbidden
  const suicideState = createInitialGoState(9);
  suicideState.board[0][1] = 'white';
  suicideState.board[1][0] = 'white';
  suicideState.sideToMove = 'black';
  const suicideCheck = isLegalGoMove(suicideState, 0, 0);
  assert.equal(suicideCheck.legal, false);
  if (!suicideCheck.legal) assert.equal(suicideCheck.reason, 'suicide');

  // Test Ko rule: after a single-stone Ko capture, immediate recapture is illegal
  let koState = createInitialGoState(9);
  koState.board[0][1] = 'black';
  koState.board[1][0] = 'black';
  koState.board[1][2] = 'black';
  koState.board[1][1] = 'white';
  koState.board[2][0] = 'white';
  koState.board[2][2] = 'white';
  koState.board[3][1] = 'white';
  koState.sideToMove = 'black';

  const takeKo = executeGoMove(koState, 2, 1);
  assert.ok(takeKo);
  assert.equal(takeKo.move.captures.length, 1);
  const immediateRecap = isLegalGoMove(takeKo.nextState, 1, 1);
  assert.equal(immediateRecap.legal, false);
  if (!immediateRecap.legal) assert.equal(immediateRecap.reason, 'ko');
});

test('Go two consecutive passes finish match with Chinese area scoring + Komi and AI picks legal moves', () => {
  let state = createInitialGoState(9, 6.5);
  state.board[0][0] = 'black';
  state.board[0][1] = 'black';
  state.board[1][0] = 'black';
  state.board[8][8] = 'white';

  const score = scoreGoBoard(state.board, 6.5);
  assert.equal(score.blackStones, 3);
  assert.equal(score.whiteStones, 1);
  assert.equal(score.whiteTotal, 7.5);
  assert.equal(score.winner, 'white');

  const pass1 = executeGoPass(state);
  assert.equal(pass1.nextState.result.status, 'ongoing');
  const pass2 = executeGoPass(pass1.nextState);
  assert.equal(pass2.nextState.result.status, 'white_win');
  assert.equal(pass2.nextState.result.reason, 'score');

  const fresh = createInitialGoState(9, 6.5);
  const aiCoord = findBestGoMove(fresh, 3, () => 0.5);
  assert.ok(aiCoord);
  assert.equal(isLegalGoMove(fresh, aiCoord.row, aiCoord.col).legal, true);
});

test('Go dead-stone marking excludes dead group from scoring and detects Atari groups', () => {
  const state = createInitialGoState(9, 6.5);
  // Black surrounds upper-left corner, White has a lone dead stone inside at (0,0)
  state.board[0][0] = 'white';
  state.board[0][2] = 'black';
  state.board[1][2] = 'black';
  state.board[2][0] = 'black';
  state.board[2][1] = 'black';
  state.board[2][2] = 'black';
  state.board[8][8] = 'white';

  // Dead stone has 2 liberties inside corner, not captured yet
  const scoreWithoutDead = scoreGoBoard(state.board, 6.5);
  const deadKeys = new Set<string>(['0,0']);
  const scoreWithDead = scoreGoBoard(state.board, 6.5, 0, 0, deadKeys);
  assert.ok(scoreWithDead.blackTerritory > scoreWithoutDead.blackTerritory);
  assert.equal(scoreWithDead.blackCaptures, 1);

  const liveEst = estimateLiveTerritory(state.board, 6.5);
  assert.equal(liveEst.blackEst, scoreWithoutDead.blackTotal);

  // Atari detection on a 1-liberty white stone at (4,4)
  const atariBoard = createInitialGoState(9).board;
  atariBoard[4][4] = 'white';
  atariBoard[3][4] = 'black';
  atariBoard[5][4] = 'black';
  atariBoard[4][3] = 'black';
  const atari = findAtariGroups(atariBoard);
  assert.equal(atari.length, 1);
  assert.deepEqual(atari[0], { row: 4, col: 4 });

  // Lv4/Lv5 AI responds tactically (saves or captures) without crashing
  const lv5State = createInitialGoState(9, 6.5);
  lv5State.board = atariBoard;
  lv5State.sideToMove = 'black';
  const cap = findBestGoMove(lv5State, 5, () => 0.5);
  assert.deepEqual(cap, { row: 4, col: 5 });
});
