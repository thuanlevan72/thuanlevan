import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyCardRoundChips,
  CARD_BANKRUPT_AID_AMOUNT,
  claimBankruptAid,
  computeEloDelta,
  createDefaultGameHubProfile,
  exportAllGameSavesJson,
  importAllGameSavesJson,
  recordAsmrLevelStars,
  recordBoardMatchResult,
} from './gameHubProfile.ts';

test('board ELO delta and AI level tracking work properly', () => {
  const initial = createDefaultGameHubProfile();
  assert.equal(initial.boards.xiangqi.elo, 1200);
  assert.equal(computeEloDelta(1200, 1200, 'win'), 12);
  assert.equal(computeEloDelta(1200, 1200, 'draw'), 0);

  const win1 = recordBoardMatchResult('chess', 'win', 5, initial);
  assert.ok(win1.eloDelta > 0);
  assert.equal(win1.profile.boards.chess.wins, 1);
  assert.equal(win1.profile.boards.chess.streak, 1);
  assert.deepEqual(win1.profile.boards.chess.clearedAiLevels, [5]);

  const win2 = recordBoardMatchResult('chess', 'win', 3, win1.profile);
  assert.deepEqual(win2.profile.boards.chess.clearedAiLevels, [3, 5]);
  assert.equal(win2.profile.boards.chess.bestStreak, 2);

  const loss = recordBoardMatchResult('chess', 'loss', 3, win2.profile);
  assert.equal(loss.profile.boards.chess.streak, 0);
  assert.equal(loss.profile.boards.chess.bestStreak, 2);
});

test('card chips betting, non-negative clamp, and bankrupt aid work', () => {
  const initial = createDefaultGameHubProfile();
  assert.equal(initial.cards.tien_len.chips, 5000);

  const win = applyCardRoundChips('tien_len', 4, 100, true, initial);
  assert.equal(win.chipDelta, 400);
  assert.equal(win.profile.cards.tien_len.chips, 5400);
  assert.equal(win.profile.cards.tien_len.streak, 1);

  const aidDenied = claimBankruptAid('tien_len', win.profile);
  assert.equal(aidDenied.granted, 0);

  const bust = applyCardRoundChips('phom', -999, 100, false, win.profile);
  assert.equal(bust.profile.cards.phom.chips, 0);

  const aidGranted = claimBankruptAid('phom', bust.profile);
  assert.equal(aidGranted.granted, CARD_BANKRUPT_AID_AMOUNT);
  assert.equal(aidGranted.profile.cards.phom.chips, CARD_BANKRUPT_AID_AMOUNT);
});

test('ASMR stars only update when beating previous best', () => {
  const initial = createDefaultGameHubProfile();
  const s2 = recordAsmrLevelStars(1, 2, initial);
  assert.equal(s2.asmr.bestStarsByLevel[1], 2);

  const s1 = recordAsmrLevelStars(1, 1, s2);
  assert.equal(s1.asmr.bestStarsByLevel[1], 2);

  const s3 = recordAsmrLevelStars(1, 3, s1);
  assert.equal(s3.asmr.bestStarsByLevel[1], 3);
});

test('exportAllGameSavesJson and importAllGameSavesJson round-trip safely and reject bad JSON', () => {
  const custom = createDefaultGameHubProfile();
  custom.boards.xiangqi.elo = 1480;
  custom.cards.tien_len.chips = 12345;
  const raw = exportAllGameSavesJson(custom);
  const parsed = importAllGameSavesJson(raw);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.profile.boards.xiangqi.elo, 1480);
    assert.equal(parsed.profile.cards.tien_len.chips, 12345);
  }
  assert.equal(importAllGameSavesJson('{bad json').ok, false);
  assert.equal(importAllGameSavesJson('{"format":"wrong"}').ok, false);
});
