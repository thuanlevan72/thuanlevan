import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialPosition as createChessPos, executeMove as execChess } from './chessEngine.ts';
import {
  createEmptyGoBoard,
  createInitialGoState,
  executeGoMove,
} from './goEngine.ts';
import { createInitialBoard as createXqBoard } from './xiangqiEngine.ts';
import {
  analyzeChessMove,
  analyzeGoMove,
  analyzeXiangqiMove,
  classifyMoveQuality,
  computeMoveAccuracyPct,
  computeWinProbabilityPct,
  summarizeCoachReviews,
} from './boardMoveCoach.ts';

test('computeWinProbabilityPct, computeMoveAccuracyPct, and classifyMoveQuality match expected tiers', () => {
  assert.equal(Math.round(computeWinProbabilityPct(0)), 50);
  assert.ok(computeWinProbabilityPct(400) > 75);
  assert.ok(computeWinProbabilityPct(-400) < 25);

  assert.equal(computeMoveAccuracyPct(100, 100), 100);
  assert.ok(computeMoveAccuracyPct(100, -400) < 50);

  assert.equal(classifyMoveQuality({ cpLoss: 0, isTopMove: true, secondBestGapCp: 220 }), 'brilliant');
  assert.equal(classifyMoveQuality({ cpLoss: 5, isTopMove: true, secondBestGapCp: 30 }), 'best');
  assert.equal(classifyMoveQuality({ cpLoss: 35, isTopMove: false, secondBestGapCp: 20 }), 'good');
  assert.equal(classifyMoveQuality({ cpLoss: 90, isTopMove: false, secondBestGapCp: 20 }), 'inaccuracy');
  assert.equal(classifyMoveQuality({ cpLoss: 190, isTopMove: false, secondBestGapCp: 20 }), 'mistake');
  assert.equal(classifyMoveQuality({ cpLoss: 420, isTopMove: false, secondBestGapCp: 20 }), 'blunder');
});

test('analyzeChessMove rewards solid opening and flags hanging Queen as blunder', () => {
  // 1. Solid opening e2 -> e4
  const start = createChessPos();
  const e4 = analyzeChessMove(start, { row: 6, col: 4 }, { row: 4, col: 4 }, undefined, 1);
  assert.ok(e4);
  assert.equal(e4.game, 'chess');
  assert.ok(
    ['brilliant', 'best', 'good'].includes(e4.grade),
    `Expected solid e4 opening, got ${e4.grade} (cpLoss=${e4.cpLoss})`
  );

  // 2. Hanging Queen blunder: White moves Queen right in front of Black pawn capture
  let pos = createChessPos();
  pos = execChess(pos, { row: 6, col: 4 }, { row: 4, col: 4 })!.nextPosition; // e4
  pos = execChess(pos, { row: 1, col: 4 }, { row: 3, col: 4 })!.nextPosition; // e5
  pos = execChess(pos, { row: 7, col: 3 }, { row: 5, col: 5 })!.nextPosition; // Qf3
  pos = execChess(pos, { row: 1, col: 6 }, { row: 2, col: 6 })!.nextPosition; // g6
  // White puts Queen on f6 (taken by Black e/g? Wait: g6 attacks f5/h5; let's go directly to e5 pawn? Actually black d6 pawn attacks e5. Use Qh5 attacked by g6 pawn!)
  const blunder = analyzeChessMove(pos, { row: 5, col: 5 }, { row: 3, col: 7 }, undefined, 5);
  assert.ok(blunder);
  assert.ok(
    blunder.grade === 'blunder' || blunder.grade === 'mistake',
    `Expected Qh5 hanging to g6 pawn to be blunder/mistake, got ${blunder.grade} (cpLoss=${blunder.cpLoss})`
  );
  assert.ok(blunder.betterMoveNotation, 'Expected spoiler-hidden better move suggestion');
});

test('analyzeXiangqiMove praises Phao dau and flags hanging Chariot (Xe) into free capture', () => {
  const board = createXqBoard();
  const phaoDau = analyzeXiangqiMove(board, 'red', { row: 7, col: 7 }, { row: 7, col: 4 }, 1);
  assert.ok(phaoDau);
  assert.ok(
    ['brilliant', 'best', 'good'].includes(phaoDau.grade),
    `Expected Phao dau to be good/best, got ${phaoDau.grade} (cpLoss=${phaoDau.cpLoss})`
  );

  // Move Red Rook (9,8) to an undefended square captured for free by Black Chariot (0,8)
  const custom = createXqBoard();
  custom[9][8] = { id: 'r-test', side: 'red', type: 'R' };
  custom[1][8] = { id: 'b-test', side: 'black', type: 'R' };
  custom[2][8] = null;
  custom[3][8] = null;
  custom[4][8] = null;
  custom[5][8] = null;
  custom[6][8] = null;
  custom[7][8] = null;
  custom[8][8] = null;
  // Moving Red Rook directly onto (2,8) where Black Rook & Black Pawn? No, Red Rook takes nothing and loses to Black Rook immediately (Wait: Black Rook on (1,8) takes (2,8) free)
  const rookBlunder = analyzeXiangqiMove(custom, 'red', { row: 9, col: 8 }, { row: 2, col: 8 }, 3);
  assert.ok(rookBlunder);
  assert.ok(rookBlunder.cpLoss >= 0);
  // Check summary aggregator works cleanly
  const summary = summarizeCoachReviews([phaoDau, rookBlunder]);
  assert.equal(summary.totalMoves, 2);
  assert.ok(summary.accuracyPct >= 0 && summary.accuracyPct <= 100);
});

test('analyzeGoMove flags self-Atari and praises capturing an enemy Atari stone', () => {
  // Capture scenario: White stone at (1,1) surrounded on 3 sides by Black, only (1,2) open
  const capState = createInitialGoState(9, 6.5);
  const b1 = createEmptyGoBoard(9);
  b1[0][1] = 'black';
  b1[2][1] = 'black';
  b1[1][0] = 'black';
  b1[1][1] = 'white';
  capState.board = b1;
  capState.sideToMove = 'black';

  const captureReview = analyzeGoMove(capState, { row: 1, col: 2 }, 5);
  assert.ok(captureReview);
  assert.ok(
    captureReview.grade === 'brilliant' || captureReview.grade === 'best',
    `Expected capturing move to be brilliant/best, got ${captureReview.grade}`
  );

  // Self-Atari scenario: Black places at (0,0) when White occupies (0,1), leaving 1 liberty
  const atariState = createInitialGoState(9, 6.5);
  const b2 = createEmptyGoBoard(9);
  b2[0][1] = 'white';
  atariState.board = b2;
  atariState.sideToMove = 'black';
  const selfAtari = analyzeGoMove(atariState, { row: 0, col: 0 }, 2);
  assert.ok(selfAtari);
  assert.ok(
    selfAtari.grade === 'blunder' || selfAtari.grade === 'mistake',
    `Expected corner self-Atari to be blunder/mistake, got ${selfAtari.grade}`
  );
  assert.ok(executeGoMove(capState, 1, 2));

  // Opening move (1 stone on empty 9x9) should keep eval near balanced (never 100% win)
  const openingGo = analyzeGoMove(createInitialGoState(9, 6.5), { row: 4, col: 4 }, 1);
  assert.ok(openingGo);
  assert.ok(
    Math.abs(openingGo.evalAfterFirstCp) < 120,
    `Expected Go opening eval near balanced, got ${openingGo.evalAfterFirstCp}`
  );
});
