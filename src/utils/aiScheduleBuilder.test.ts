import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAiBlocksToCalendar,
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
