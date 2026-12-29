import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialChronosDatabase } from './chronosSeed.ts';
import {
  loadChronosOfflineSnapshot,
  markChronosOfflineSynced,
  saveChronosOfflineSnapshot,
} from './chronosOfflineSync.ts';

test('chronosOfflineSync round-trips snapshots and clears pendingSync flag', () => {
  const store = new Map<string, string>();
  const mockWindow = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = mockWindow;
  try {
    const db = createInitialChronosDatabase({ userId: 'u-test' });
    saveChronosOfflineSnapshot('u-test', db, true);

    const pending = loadChronosOfflineSnapshot('u-test');
    assert.ok(pending);
    assert.equal(pending.pendingSync, true);
    assert.equal(pending.db.userId, 'u-test');

    markChronosOfflineSynced('u-test');
    const synced = loadChronosOfflineSnapshot('u-test');
    assert.ok(synced);
    assert.equal(synced.pendingSync, false);

    assert.equal(loadChronosOfflineSnapshot('missing-user'), null);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
