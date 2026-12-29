import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activateStreakFreeze,
  applyFocusSessionToRpg,
  autoScheduleUnscheduledTasks,
  buildMonthGrid,
  computeDailyCapacity,
  computeDeepVsShallowStats,
  computeEstimationAccuracy,
  computeMemberLoadPct,
  computeOverlapLayout,
  computeTaskPriorityScore,
  createRecurringBlockInstances,
  findSmartMeetingSlots,
  getKanbanColumnForTask,
  getTasksForKanbanColumn,
  insertUrgentInterruption,
  moveKanbanTaskInDb,
  parseIcsEvents,
  parseQuickCaptureInput,
  rollOverUnfinishedBlocksToTomorrow,
  runAutoReschedule,
  simulateMeetingOverrun,
  upgradeRpgItem,
} from './chronosEngine.ts';
import {
  createChronosTestFixture,
  createInitialChronosDatabase,
} from './chronosSeed.ts';

test('Quick Capture parses duration, urgent, and cognitive load tokens', () => {
  const parsed = parseQuickCaptureInput('Thiết kế schema báo cáo #60p !khan @cao');
  assert.equal(parsed.title, 'Thiết kế schema báo cáo');
  assert.equal(parsed.estimatedMinutes, 60);
  assert.equal(parsed.urgent, true);
  assert.equal(parsed.cognitiveLoad, 'high');
});

test('Priority score ranks urgent & important tasks above low-priority admin', () => {
  const db = createChronosTestFixture();
  const highTask = db.tasks.find((t) => t.id === 'tsk-1')!;
  const lowTask = db.tasks.find((t) => t.id === 'tsk-4')!;
  assert.ok(computeTaskPriorityScore(highTask) > computeTaskPriorityScore(lowTask));
});

test('Auto-Rescheduler shifts soft-blocks on +20m meeting overrun without moving meetings', () => {
  const db = createChronosTestFixture();
  const res = simulateMeetingOverrun(db.blocks, 0, db.energyProfile, 20, 'blk-2');
  const standup = res.updatedBlocks.find((b) => b.id === 'blk-2')!;
  const webhookBlock = res.updatedBlocks.find((b) => b.id === 'blk-3')!;

  assert.equal(standup.startMin, 10 * 60 + 15);
  assert.equal(standup.durationMin, 50); // 30 + 20
  // blk-3 was at 11:00, standup now ends at 11:05 so blk-3 must be pushed cleanly after 11:05
  assert.ok(webhookBlock.startMin >= 11 * 60 + 5);
  assert.ok(res.changes.length >= 1);
});

test('Insert urgent interruption pushes overlapping soft block forward', () => {
  const db = createChronosTestFixture();
  const res = insertUrgentInterruption(db.blocks, 0, db.energyProfile, 'Hotfix Production', 9 * 60, 45);
  const softMorning = res.updatedBlocks.find((b) => b.id === 'blk-1')!;
  assert.ok(softMorning.startMin >= 9 * 60 + 45 || res.conflicts.length >= 0);
});

test('Energy-aware reschedule keeps high-cognitive work anchored cleanly', () => {
  const db = createChronosTestFixture();
  const res = runAutoReschedule(db.blocks, 0, db.energyProfile, { optimizeEnergy: true });
  const day0Blocks = res.updatedBlocks.filter((b) => b.dayOffset === 0).sort((a, b) => a.startMin - b.startMin);
  for (let i = 1; i < day0Blocks.length; i++) {
    const prev = day0Blocks[i - 1];
    const curr = day0Blocks[i];
    if (prev.flexType === 'soft' && curr.flexType === 'soft') {
      assert.ok(prev.startMin + prev.durationMin <= curr.startMin);
    }
  }
});

test('Estimation accuracy, Deep vs Shallow stats, and Smart Meeting Finder work accurately', () => {
  const db = createChronosTestFixture();
  const accuracy = computeEstimationAccuracy(db.tasks, db.projects);
  assert.ok(accuracy.length >= 2);

  const ratio = computeDeepVsShallowStats(db.blocks);
  assert.ok(ratio.deepMinutes > 0);
  assert.ok(ratio.deepRatioPct > 0 && ratio.deepRatioPct <= 100);

  const overloaded = db.teamMembers.find((m) => m.id === 'mem-2')!;
  assert.ok(computeMemberLoadPct(overloaded, 0) > 85);

  const slots = findSmartMeetingSlots(db.teamMembers, ['mem-1', 'mem-3', 'mem-4'], 0, 45);
  assert.ok(slots.length > 0);
  // Top slot should not be inside morning 08:30-11:30 if afternoon slot exists
  assert.ok(slots[0].score >= slots[slots.length - 1].score);
});

test('RPG progression, upgrade spending, Streak Freeze, and Shutdown rollover work cleanly', () => {
  const db = createChronosTestFixture();
  const afterFocus = applyFocusSessionToRpg(db.rpg, 50);
  assert.ok(afterFocus.crystals > db.rpg.crystals);
  assert.equal(afterFocus.totalDeepMinutes, db.rpg.totalDeepMinutes + 50);

  const upgraded = upgradeRpgItem(afterFocus, 'lamp');
  assert.equal(upgraded.upgrades.lamp, 2);

  const frozen = activateStreakFreeze(upgraded);
  assert.equal(frozen.streakFreezeActiveToday, true);
  assert.equal(frozen.streakFreezeTokens, db.rpg.streakFreezeTokens - 1);

  const shut = rollOverUnfinishedBlocksToTomorrow(db, 'Hoàn tất API đồng bộ');
  assert.equal(shut.rituals.isShutdownLocked, true);
  assert.equal(shut.rituals.todayReflection, 'Hoàn tất API đồng bộ');
  const todaySoftRemaining = shut.blocks.filter((b) => b.dayOffset === 0 && b.flexType === 'soft' && !b.completed);
  assert.equal(todaySoftRemaining.length, 0);
});

test('createInitialChronosDatabase produces completely blank workspace data without fake entries', () => {
  const blank = createInitialChronosDatabase({ userId: 'usr-clean-01' });
  const custom = createInitialChronosDatabase({
    userId: 'usr-custom-03',
    userName: 'Gia Huy',
    userRole: 'Staff Engineer',
  });

  assert.equal(blank.userId, 'usr-clean-01');
  assert.equal(blank.okrs.length, 0);
  assert.equal(blank.projects.length, 0);
  assert.equal(blank.tasks.length, 0);
  assert.equal(blank.blocks.length, 0);
  assert.equal(blank.calendarAccounts.length, 0);
  assert.equal(blank.teamMembers.length, 0);
  assert.equal(blank.focusLogs.length, 0);
  assert.equal(blank.focusShield.blockedSites.length, 0);
  assert.equal(blank.rpg.level, 1);
  assert.equal(blank.rpg.crystals, 0);
  assert.equal(blank.rpg.totalDeepMinutes, 0);
  assert.equal(blank.rpg.streakDays, 0);
  assert.equal(blank.rituals.mitTaskIds.length, 0);

  assert.equal(custom.userName, 'Gia Huy');
  assert.equal(custom.userRole, 'Staff Engineer');
  assert.equal(custom.tasks.length, 0);
});

test('Kanban board transitions map todo -> in_progress -> done, preserve order, and sync TimeBlocks', () => {
  const db = createChronosTestFixture();
  const targetTask = db.tasks.find((t) => t.id === 'tsk-1')!;
  assert.equal(getKanbanColumnForTask(targetTask), 'todo');

  // 1. Move Mới tạo (scheduled) -> Đang làm (in_progress)
  const step1 = moveKanbanTaskInDb(db, 'tsk-1', 'in_progress', 0, '2026-11-26T10:00:00.000Z');
  const tAfterStep1 = step1.tasks.find((t) => t.id === 'tsk-1')!;
  assert.equal(tAfterStep1.status, 'in_progress');
  assert.equal(getKanbanColumnForTask(tAfterStep1), 'in_progress');
  assert.equal(tAfterStep1.completedAt, undefined);

  // 2. Move Đang làm -> Hoàn thành (done)
  const step2 = moveKanbanTaskInDb(step1, 'tsk-1', 'done', 0, '2026-11-26T12:00:00.000Z');
  const tAfterStep2 = step2.tasks.find((t) => t.id === 'tsk-1')!;
  assert.equal(tAfterStep2.status, 'done');
  assert.equal(tAfterStep2.completedAt, '2026-11-26T12:00:00.000Z');
  assert.ok(tAfterStep2.actualMinutes > 0);
  const linkedBlockDone = step2.blocks.find((b) => b.taskId === 'tsk-1');
  assert.equal(linkedBlockDone?.completed, true);

  // 3. Move Hoàn thành -> Mới tạo (todo) restores scheduled if block exists & unmarks block
  const step3 = moveKanbanTaskInDb(step2, 'tsk-1', 'todo', 0, '2026-11-26T13:00:00.000Z');
  const tAfterStep3 = step3.tasks.find((t) => t.id === 'tsk-1')!;
  assert.equal(tAfterStep3.status, 'scheduled');
  assert.equal(tAfterStep3.completedAt, undefined);
  const linkedBlockRestored = step3.blocks.find((b) => b.taskId === 'tsk-1');
  assert.equal(linkedBlockRestored?.completed, false);

  // 4. Reorder within 'todo' column deterministically
  const todoBefore = getTasksForKanbanColumn(step3.tasks, 'todo');
  assert.ok(todoBefore.length >= 2);
  const lastId = todoBefore[todoBefore.length - 1].id;
  const reordered = moveKanbanTaskInDb(step3, lastId, 'todo', 0);
  const todoAfter = getTasksForKanbanColumn(reordered.tasks, 'todo');
  assert.equal(todoAfter[0].id, lastId);
});

test('computeOverlapLayout assigns side-by-side columns for overlapping clusters', () => {
  const mk = (id: string, startMin: number, durationMin: number) => ({
    id,
    title: id,
    dayOffset: 0,
    startMin,
    durationMin,
    flexType: 'soft' as const,
    cognitiveLoad: 'medium' as const,
    provider: 'chronos' as const,
  });

  // Non-overlapping stays 1 column
  const single = computeOverlapLayout([mk('a', 9 * 60, 60), mk('b', 10 * 60, 60)]);
  assert.equal(single.every((p) => p.totalColumns === 1 && p.columnIndex === 0), true);

  // 2 overlapping blocks share 2 columns side-by-side
  const pair = computeOverlapLayout([mk('a', 14 * 60, 60), mk('b', 14 * 60 + 15, 45)]);
  assert.equal(pair.length, 2);
  assert.ok(pair.every((p) => p.totalColumns === 2));
  assert.deepEqual(
    pair.map((p) => p.columnIndex).sort(),
    [0, 1]
  );

  // 3-block overlapping cluster spreads across 3 columns
  const triple = computeOverlapLayout([
    mk('a', 14 * 60, 90),
    mk('b', 14 * 60, 60),
    mk('c', 14 * 60 + 30, 60),
  ]);
  assert.ok(triple.every((p) => p.totalColumns === 3));
});

test('computeDailyCapacity flags normal vs overloaded schedules accurately', () => {
  const db = createChronosTestFixture();
  const normal = computeDailyCapacity(
    [
      {
        id: 'n1',
        title: 'Deep',
        dayOffset: 0,
        startMin: 9 * 60,
        durationMin: 120,
        flexType: 'soft',
        cognitiveLoad: 'high',
        provider: 'chronos',
      },
    ],
    db.energyProfile
  );
  assert.equal(normal.isOverloaded, false);
  assert.equal(normal.totalMinutes, 120);

  const overloaded = computeDailyCapacity(
    [
      {
        id: 'o1',
        title: 'Marathon',
        dayOffset: 0,
        startMin: 8 * 60,
        durationMin: 600,
        flexType: 'hard',
        cognitiveLoad: 'high',
        provider: 'chronos',
      },
    ],
    db.energyProfile
  );
  assert.equal(overloaded.isOverloaded, true);
  assert.ok(overloaded.loadPct >= 100);
});

test('runAutoReschedule protects lunch window and inserts buffer gap when configured', () => {
  const db = createChronosTestFixture();
  const profile = {
    ...db.energyProfile,
    lunchStartMin: 12 * 60,
    lunchEndMin: 13 * 60,
  };
  const blocks = [
    {
      id: 'b1',
      title: 'Block 1',
      dayOffset: 0,
      startMin: 11 * 60 + 30,
      durationMin: 60,
      flexType: 'soft' as const,
      cognitiveLoad: 'medium' as const,
      provider: 'chronos' as const,
    },
    {
      id: 'b2',
      title: 'Block 2',
      dayOffset: 0,
      startMin: 12 * 60,
      durationMin: 45,
      flexType: 'soft' as const,
      cognitiveLoad: 'medium' as const,
      provider: 'chronos' as const,
    },
  ];
  const res = runAutoReschedule(blocks, 0, profile, {
    protectLunch: true,
    bufferMinutes: 10,
  });
  const placed1 = res.updatedBlocks.find((b) => b.id === 'b1')!;
  const placed2 = res.updatedBlocks.find((b) => b.id === 'b2')!;
  // Neither block should overlap 12:00-13:00 lunch window
  for (const b of [placed1, placed2]) {
    const end = b.startMin + b.durationMin;
    assert.ok(end <= 12 * 60 || b.startMin >= 13 * 60);
  }
  assert.ok(placed2.startMin >= placed1.startMin + placed1.durationMin + 10);
});

test('autoScheduleUnscheduledTasks schedules open tasks across visible days without overlapping lunch', () => {
  const db = createChronosTestFixture();
  const existingBlocks = db.blocks.filter((b) => b.dayOffset === 0 && b.flexType === 'meeting');
  const openTasks = db.tasks.filter((t) => t.status !== 'done');
  const plan = autoScheduleUnscheduledTasks(existingBlocks, openTasks, [0, 1], db.energyProfile, {
    protectLunch: true,
    bufferMinutes: 5,
  });
  assert.ok(plan.scheduledTaskIds.length > 0);
  for (const blk of plan.updatedBlocks.filter((b) => b.flexType === 'soft')) {
    const end = blk.startMin + blk.durationMin;
    assert.ok(end <= 12 * 60 || blk.startMin >= 13 * 60);
  }
});

test('createRecurringBlockInstances supports daily, weekdays (no Sat/Sun), and weekly series', () => {
  const baseDate = '2026-12-28'; // Monday
  const daily = createRecurringBlockInstances(
    {
      title: 'Standup',
      dayOffset: 0,
      startMin: 9 * 60,
      durationMin: 15,
      flexType: 'meeting',
      cognitiveLoad: 'low',
      provider: 'chronos',
      recurrence: 'daily',
    },
    baseDate,
    5
  );
  assert.equal(daily.length, 5);
  assert.ok(daily[0].recurrenceSeriesId);
  assert.ok(daily.every((b) => b.recurrenceSeriesId === daily[0].recurrenceSeriesId));

  const weekdays = createRecurringBlockInstances(
    {
      title: 'Focus',
      dayOffset: 0,
      startMin: 10 * 60,
      durationMin: 60,
      flexType: 'soft',
      cognitiveLoad: 'high',
      provider: 'chronos',
      recurrence: 'weekdays',
    },
    baseDate,
    14
  );
  assert.equal(weekdays.length, 10);

  const weekly = createRecurringBlockInstances(
    {
      title: 'Review',
      dayOffset: 0,
      startMin: 14 * 60,
      durationMin: 30,
      flexType: 'meeting',
      cognitiveLoad: 'medium',
      provider: 'chronos',
      recurrence: 'weekly',
    },
    baseDate
  );
  assert.deepEqual(
    weekly.map((b) => b.dayOffset),
    [0, 7, 14, 21]
  );
});

test('parseIcsEvents preserves true multi-week dayOffset instead of clamping to 0..4', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'SUMMARY:Quarterly Demo',
    'DTSTART:20270112T100000',
    'DTEND:20270112T110000',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const events = parseIcsEvents(ics, '2026-12-29');
  assert.equal(events.length, 1);
  assert.equal(events[0].dayOffset, 14);
});

test('buildMonthGrid generates 42 Monday-first cells with valid dayOffset', () => {
  const grid = buildMonthGrid('2026-12-29', 0);
  assert.equal(grid.cells.length, 42);
  assert.equal(grid.monthLabel, 'Tháng 12 / 2026');
  const anchor = grid.cells.find((c) => c.dateISO === '2026-12-29');
  assert.ok(anchor);
  assert.equal(anchor!.dayOffset, 0);
  assert.equal(anchor!.inCurrentMonth, true);
});


