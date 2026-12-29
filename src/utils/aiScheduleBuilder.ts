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
}

const MIN_START = 6 * 60; // 06:00
const MAX_START = 22 * 60; // 22:00
const MIN_DURATION = 15;
const MAX_DURATION = 240;

function snap15(val: number): number {
  return Math.round(val / 15) * 15;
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
 * Validates, snaps to 15-minute slots, avoids lunch window (when enabled),
 * and eliminates overlaps across Gemini-generated schedule blocks.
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

    const startMin = Math.max(MIN_START, Math.min(MAX_START, snap15(rawStart)));
    const durationMin = Math.max(MIN_DURATION, Math.min(MAX_DURATION, snap15(rawDur)));

    parsed.push({
      title,
      startMin,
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
  let cursorEnd = MIN_START;

  for (let i = 0; i < parsed.length; i += 1) {
    const entry = parsed[i];
    let start = entry.startMin;

    // Prevent overlapping previous AI block (with optional buffer)
    if (result.length > 0 && start < cursorEnd) {
      start = Math.min(MAX_START, snap15(cursorEnd + bufferMin));
    }

    // Avoid lunch window if protectLunch is enabled
    if (protectLunch && start < lunchEnd && start + entry.durationMin > lunchStart) {
      start = Math.min(MAX_START, snap15(lunchEnd + bufferMin));
    }

    // Fit cleanly inside 23:00 boundary
    const maxAllowedDur = Math.max(MIN_DURATION, 23 * 60 - start);
    const duration = Math.min(entry.durationMin, maxAllowedDur);
    if (start >= 22 * 60 + 45) continue;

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
  mode: 'replace_day' | 'append'
): TimeBlock[] {
  if (aiBlocks.length === 0) return existingBlocks;

  if (mode === 'replace_day') {
    const kept = existingBlocks.filter(
      (b) => b.dayOffset !== dayOffset || b.provider !== 'chronos' || b.flexType === 'external'
    );
    return [...kept, ...aiBlocks];
  }

  const occupied = existingBlocks
    .filter((b) => b.dayOffset === dayOffset)
    .map((b) => ({ start: b.startMin, end: b.startMin + b.durationMin }))
    .sort((a, b) => a.start - b.start);

  const placed: TimeBlock[] = [];
  for (const block of aiBlocks) {
    let start = block.startMin;
    const dur = block.durationMin;
    for (let guard = 0; guard < 40; guard += 1) {
      const hit = occupied.find((o) => start < o.end && start + dur > o.start);
      if (!hit) break;
      start = snap15(hit.end + 5);
    }
    if (start >= 22 * 60 + 45) continue;
    const finalDur = Math.min(dur, Math.max(MIN_DURATION, 23 * 60 - start));
    placed.push({ ...block, startMin: start, durationMin: finalDur });
    occupied.push({ start, end: start + finalDur });
    occupied.sort((a, b) => a.start - b.start);
  }

  return [...existingBlocks, ...placed];
}
