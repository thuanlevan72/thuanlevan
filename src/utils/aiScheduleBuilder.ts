import type { BlockFlexType, CognitiveLoad, TimeBlock } from './chronosTypes.ts';

export interface AiSuggestedBlock {
  title: string;
  startMin: number;
  durationMin: number;
  flexType: BlockFlexType;
  cognitiveLoad: CognitiveLoad;
  taskId?: string;
  notes?: string;
}

export interface SanitizeAiBlockOptions {
  protectLunch?: boolean;
  lunchStartMin?: number;
  lunchEndMin?: number;
  bufferMin?: number;
  minStartMin?: number;
  maxEndMin?: number;
}

const MIN_START = 6 * 60; // 06:00
const MAX_START = 22 * 60 + 30; // 22:30
const DEFAULT_MAX_END = 23 * 60; // 23:00
const MIN_DURATION = 15;
const MAX_DURATION = 240;

function snap15(val: number): number {
  return Math.round(val / 15) * 15;
}

/**
 * Rounds the current local time up to the next 15-minute slot within [06:00, 22:30]
 * so AI schedules for "today" never land in the past.
 */
export function computeMinStartMinForToday(nowMinutes: number): number {
  const safe = Number.isFinite(nowMinutes) ? nowMinutes : MIN_START;
  return Math.max(MIN_START, Math.min(MAX_START, Math.ceil(safe / 15) * 15));
}

function normalizeFlexType(raw: unknown): BlockFlexType {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'hard' || s === 'fixed') return 'hard';
  if (s === 'meeting' || s === 'call') return 'meeting';
  return 'soft';
}

function normalizeCognitiveLoad(raw: unknown): CognitiveLoad {
  const s = String(raw ?? '').toLowerCase();
  if (s === 'high' || s === 'deep') return 'high';
  if (s === 'low' || s === 'light') return 'low';
  return 'medium';
}

/**
 * Validates, snaps to 15-minute slots, respects optional minStartMin/maxEndMin bounds,
 * avoids lunch window (when enabled and not already past), and eliminates overlaps
 * across Gemini-generated schedule blocks.
 */
export function sanitizeAiSuggestedBlocks(
  rawBlocks: unknown,
  dayOffset: number,
  opts?: SanitizeAiBlockOptions
): TimeBlock[] {
  if (!Array.isArray(rawBlocks)) return [];

  const protectLunch = opts?.protectLunch ?? true;
  const lunchStart = opts?.lunchStartMin ?? 12 * 60;
  const lunchEnd = opts?.lunchEndMin ?? 13 * 60;
  const bufferMin = Math.max(0, Math.min(30, opts?.bufferMin ?? 5));
  const effectiveMinStart =
    opts?.minStartMin != null && Number.isFinite(opts.minStartMin)
      ? computeMinStartMinForToday(opts.minStartMin)
      : MIN_START;
  const effectiveMaxEnd =
    opts?.maxEndMin != null && Number.isFinite(opts.maxEndMin)
      ? Math.max(effectiveMinStart + MIN_DURATION, Math.min(DEFAULT_MAX_END, opts.maxEndMin))
      : DEFAULT_MAX_END;

  const parsed: Array<{
    title: string;
    startMin: number;
    durationMin: number;
    flexType: BlockFlexType;
    cognitiveLoad: CognitiveLoad;
    taskId?: string;
    notes?: string;
  }> = [];

  for (const item of rawBlocks) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
    if (!title) continue;

    const rawStart = Number(obj.startMin);
    const rawDur = Number(obj.durationMin);
    if (!Number.isFinite(rawStart) || !Number.isFinite(rawDur)) continue;

    const clampedStart = Math.max(effectiveMinStart, Math.min(MAX_START, snap15(rawStart)));
    const durationMin = Math.max(MIN_DURATION, Math.min(MAX_DURATION, snap15(rawDur)));

    parsed.push({
      title,
      startMin: clampedStart,
      durationMin,
      flexType: normalizeFlexType(obj.flexType),
      cognitiveLoad: normalizeCognitiveLoad(obj.cognitiveLoad),
      taskId: typeof obj.taskId === 'string' && obj.taskId.trim() ? obj.taskId.trim() : undefined,
      notes: typeof obj.notes === 'string' && obj.notes.trim() ? obj.notes.trim().slice(0, 240) : undefined,
    });
  }

  parsed.sort((a, b) => a.startMin - b.startMin);

  const stamp = Date.now().toString(36);
  const result: TimeBlock[] = [];
  let cursorEnd = effectiveMinStart;
  const shouldCheckLunch = protectLunch && effectiveMinStart < lunchEnd;

  for (let i = 0; i < parsed.length; i += 1) {
    const entry = parsed[i];
    let start = Math.max(effectiveMinStart, entry.startMin);

    // Prevent overlapping previous AI block (with optional buffer)
    if (result.length > 0 && start < cursorEnd) {
      start = Math.min(MAX_START, Math.max(effectiveMinStart, snap15(cursorEnd + bufferMin)));
    }

    // Avoid lunch window if protectLunch is enabled and lunch has not already passed
    if (shouldCheckLunch && start < lunchEnd && start + entry.durationMin > lunchStart) {
      start = Math.min(MAX_START, Math.max(effectiveMinStart, snap15(lunchEnd + bufferMin)));
    }

    // Ensure at least MIN_DURATION remains before effectiveMaxEnd
    if (start + MIN_DURATION > effectiveMaxEnd) continue;

    const maxAllowedDur = Math.max(MIN_DURATION, effectiveMaxEnd - start);
    const duration = Math.min(entry.durationMin, maxAllowedDur);

    result.push({
      id: `ai-blk-${stamp}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      taskId: entry.taskId,
      title: entry.title,
      dayOffset,
      startMin: start,
      durationMin: duration,
      flexType: entry.flexType,
      cognitiveLoad: entry.cognitiveLoad,
      provider: 'chronos',
      notes: entry.notes,
    });
    cursorEnd = start + duration;
  }

  return result;
}

/**
 * Merges sanitized AI blocks onto a target day.
 * - 'replace_day': replaces Chronos blocks on that day while preserving external/synced events.
 * - 'append': keeps all existing blocks and shifts colliding AI blocks to the next free slot.
 */
export function applyAiBlocksToCalendar(
  existingBlocks: TimeBlock[],
  aiBlocks: TimeBlock[],
  dayOffset: number,
  mode: 'replace_day' | 'append',
  opts?: { minStartMin?: number }
): TimeBlock[] {
  if (aiBlocks.length === 0) return existingBlocks;

  if (mode === 'replace_day') {
    const kept = existingBlocks.filter(
      (b) => b.dayOffset !== dayOffset || b.provider !== 'chronos' || b.flexType === 'external'
    );
    return [...kept, ...aiBlocks];
  }

  const effectiveMinStart =
    opts?.minStartMin != null && Number.isFinite(opts.minStartMin)
      ? computeMinStartMinForToday(opts.minStartMin)
      : MIN_START;

  const occupied = existingBlocks
    .filter((b) => b.dayOffset === dayOffset)
    .map((b) => ({ start: b.startMin, end: b.startMin + b.durationMin }))
    .sort((a, b) => a.start - b.start);

  const placed: TimeBlock[] = [];
  for (const block of aiBlocks) {
    let start = Math.max(effectiveMinStart, block.startMin);
    const dur = block.durationMin;
    for (let guard = 0; guard < 40; guard += 1) {
      const hit = occupied.find((o) => start < o.end && start + dur > o.start);
      if (!hit) break;
      start = snap15(hit.end + 5);
    }
    if (start + MIN_DURATION > DEFAULT_MAX_END) continue;
    const finalDur = Math.min(dur, Math.max(MIN_DURATION, DEFAULT_MAX_END - start));
    placed.push({ ...block, startMin: start, durationMin: finalDur });
    occupied.push({ start, end: start + finalDur });
    occupied.sort((a, b) => a.start - b.start);
  }

  return [...existingBlocks, ...placed];
}
