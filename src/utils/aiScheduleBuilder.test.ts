import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAiBlocksToCalendar,
  computeMinStartMinForToday,
  sanitizeAiSuggestedBlocks,
} from './aiScheduleBuilder.ts';
import type { TimeBlock } from './chronosTypes.ts';

test('sanitizeAiSuggestedBlocks snaps to 15m, avoids lunch, and resolves overlaps', () => {
  const blocks = sanitizeAiSuggestedBlocks(
    [
      { title: 'Deep Work API', startMin: 512, durationMin: 88, flexType: 'soft', cognitiveLoad: 'high' },
      { title: 'Code Review', startMin: 550, durationMin: 45, flexType: 'soft', cognitiveLoad: 'medium' },
      { title: 'Ăn trưa bị lệch', startMin: 710, durationMin: 45, flexType: 'soft', cognitiveLoad: 'low' },
      { title: '   ', startMin: 600, durationMin: 30, flexType: 'soft', cognitiveLoad: 'low' },
    ],
    0,
    { protectLunch: true, lunchStartMin: 720, lunchEndMin: 780, bufferMin: 5 }
  );

  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].startMin, 510);
  assert.equal(blocks[0].durationMin, 90);
  assert.ok(blocks[1].startMin >= blocks[0].startMin + blocks[0].durationMin);
  // Lunch-colliding block gets pushed past 13:00 (780)
  assert.ok(blocks[2].startMin >= 780);
  assert.equal(blocks[0].provider, 'chronos');
});

test('applyAiBlocksToCalendar supports replace_day and append without dropping external blocks', () => {
  const existing: TimeBlock[] = [
    {
      id: 'ext-1',
      title: 'Họp Google Sync',
      dayOffset: 0,
      startMin: 540,
      durationMin: 60,
      flexType: 'external',
      cognitiveLoad: 'medium',
      provider: 'google',
    },
    {
      id: 'chr-1',
      title: 'Việc cũ Chronos',
      dayOffset: 0,
      startMin: 600,
      durationMin: 60,
      flexType: 'soft',
      cognitiveLoad: 'high',
      provider: 'chronos',
    },
  ];

  const aiBlocks = sanitizeAiSuggestedBlocks(
    [{ title: 'Thiết kế kiến trúc', startMin: 540, durationMin: 60, flexType: 'soft', cognitiveLoad: 'high' }],
    0
  );

  const replaced = applyAiBlocksToCalendar(existing, aiBlocks, 0, 'replace_day');
  assert.equal(replaced.some((b) => b.id === 'ext-1'), true);
  assert.equal(replaced.some((b) => b.id === 'chr-1'), false);
  assert.equal(replaced.some((b) => b.title === 'Thiết kế kiến trúc'), true);

  const appended = applyAiBlocksToCalendar(existing, aiBlocks, 0, 'append');
  assert.equal(appended.length, 3);
  const inserted = appended.find((b) => b.title === 'Thiết kế kiến trúc')!;
  // Shifted past existing 540..660 occupied range
  assert.ok(inserted.startMin >= 660);
});

test('computeMinStartMinForToday rounds up to next 15m slot and clamps to [06:00, 22:30]', () => {
  assert.equal(computeMinStartMinForToday(17 * 60 + 7), 17 * 60 + 15);
  assert.equal(computeMinStartMinForToday(17 * 60 + 15), 17 * 60 + 15);
  assert.equal(computeMinStartMinForToday(3 * 60), 6 * 60);
  assert.equal(computeMinStartMinForToday(23 * 60 + 40), 22 * 60 + 30);
});

test('sanitizeAiSuggestedBlocks enforces minStartMin so late-day schedules never land in the past', () => {
  const minStart = computeMinStartMinForToday(17 * 60 + 7); // 17:15 (1035)
  const blocks = sanitizeAiSuggestedBlocks(
    [
      { title: 'Deep Work sáng', startMin: 8 * 60 + 30, durationMin: 90, flexType: 'soft', cognitiveLoad: 'high' },
      { title: 'Ăn trưa', startMin: 12 * 60, durationMin: 60, flexType: 'soft', cognitiveLoad: 'low' },
      { title: 'Tập gym tối', startMin: 18 * 60, durationMin: 60, flexType: 'soft', cognitiveLoad: 'low' },
      { title: 'Tổng kết muộn', startMin: 22 * 60 + 30, durationMin: 60, flexType: 'soft', cognitiveLoad: 'low' },
    ],
    0,
    { protectLunch: true, lunchStartMin: 720, lunchEndMin: 780, bufferMin: 5, minStartMin: minStart }
  );

  assert.ok(blocks.length >= 2);
  for (const b of blocks) {
    assert.ok(b.startMin >= minStart, `Block "${b.title}" started before 17:15 (${b.startMin})`);
    assert.ok(b.startMin + b.durationMin <= 23 * 60, `Block "${b.title}" exceeded 23:00`);
  }

  // Future day (no minStartMin) still allows 08:30 blocks
  const futureBlocks = sanitizeAiSuggestedBlocks(
    [{ title: 'Deep Work sáng mai', startMin: 8 * 60 + 30, durationMin: 90, flexType: 'soft', cognitiveLoad: 'high' }],
    1
  );
  assert.equal(futureBlocks[0].startMin, 8 * 60 + 30);
});

test('applyAiBlocksToCalendar append respects minStartMin', () => {
  const aiBlocks = sanitizeAiSuggestedBlocks(
    [{ title: 'Ôn bài', startMin: 9 * 60, durationMin: 60, flexType: 'soft', cognitiveLoad: 'medium' }],
    0
  );
  const placed = applyAiBlocksToCalendar([], aiBlocks, 0, 'append', { minStartMin: 17 * 60 + 15 });
  assert.equal(placed.length, 1);
  assert.ok(placed[0].startMin >= 17 * 60 + 15);
});
