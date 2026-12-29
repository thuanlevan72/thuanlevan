import type { ChronosDatabase } from './chronosTypes.ts';

const OFFLINE_PREFIX = 'chronosflow-offline-snapshot-v1:';

export interface ChronosOfflineSnapshot {
  db: ChronosDatabase;
  pendingSync: boolean;
  updatedAt: string;
}

function getStorageKey(userId: string): string {
  return `${OFFLINE_PREFIX}${userId || 'guest-default'}`;
}

export function saveChronosOfflineSnapshot(
  userId: string,
  db: ChronosDatabase,
  pendingSync: boolean
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload: ChronosOfflineSnapshot = {
      db,
      pendingSync,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or restricted-mode errors
  }
}

export function loadChronosOfflineSnapshot(userId: string): ChronosOfflineSnapshot | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChronosOfflineSnapshot>;
    if (!parsed || typeof parsed !== 'object' || !parsed.db || !Array.isArray(parsed.db.tasks)) {
      return null;
    }
    return {
      db: parsed.db,
      pendingSync: Boolean(parsed.pendingSync),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function markChronosOfflineSynced(userId: string): void {
  const existing = loadChronosOfflineSnapshot(userId);
  if (!existing) return;
  saveChronosOfflineSnapshot(userId, existing.db, false);
}
