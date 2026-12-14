import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrame, clearFrame, createFx, composite } from '../vendor/pixelfx/core/fx.js';
import { effects } from '../vendor/pixelfx/fx/index.js';
import {
  isValidPixelFxId,
  PIXEL_FX_CATEGORIES,
  PIXEL_FX_COUNT,
  PIXEL_FX_IDS,
  PixelFxCanvasEngine,
  pickBoardPixelFx,
  pickTdMilestoneFx,
  pickTdOverheatFx,
  pickTdTowerFx,
} from './pixelFxCanvasEngine.ts';

test('All 240+ patch-gg/pixelfx effects instantiate, step, draw, and composite cleanly without throwing', () => {
  assert.ok(PIXEL_FX_COUNT >= 240, `Expected >= 240 effects, found ${PIXEL_FX_COUNT}`);
  assert.ok(PIXEL_FX_CATEGORIES.length >= 20);

  const registry = effects as unknown as Record<string, { meta?: { size?: number[]; origin?: number[] } }>;
  for (const id of PIXEL_FX_IDS) {
    const mod = registry[id];
    const [rawW, rawH] = mod?.meta?.size ?? [128, 128];
    const [rawOx, rawOy] = mod?.meta?.origin ?? [Math.floor(rawW / 2), Math.floor(rawH / 2)];
    const fw = Math.max(8, Math.min(480, Math.round(rawW)));
    const fh = Math.max(8, Math.min(480, Math.round(rawH)));
    const frame = createFrame(fw, fh, -Math.round(rawOx), -Math.round(rawOy));
    const rgba = new Uint8ClampedArray(fw * fh * 4);

    const fx = createFx(mod, { x: 0, y: 0, seed: 7 });
    fx.update(0.08);
    clearFrame(frame);
    fx.draw(frame);
    composite(frame, rgba, null, 1);
  }
});

test('Domain mappings for PrismTD and Board Games resolve valid PixelFX IDs across presets', () => {
  const gunTypes = [
    'gatling',
    'shotgun',
    'flamer',
    'saw',
    'mortar',
    'missile',
    'railgun',
    'prism_refract',
    'orbital',
    'hyperion',
    'singularity',
    'mothership',
    'sovereign_fleet',
    'supernova',
    'chronos',
    'aegis_bastion',
    'astral_ark',
    'aurelia_cannon',
    'paradox_scythe',
    'nebula_core',
    'tesla',
    'tempest',
    'aurora_spire',
    'thunder_loom',
    'beacon',
    'cryo',
    'radar',
    'quantum_prism',
  ];
  for (const gun of gunTypes) {
    for (const preset of ['all', 'elemental', 'combat', 'arcane_holy', 'scifi_void'] as const) {
      for (let s = 0; s < 4; s++) {
        const id = pickTdTowerFx(gun, s, preset);
        assert.ok(isValidPixelFxId(id), `Invalid TD gun FX ${id} for ${gun}/${preset}`);
      }
    }
  }

  for (const oh of [
    'phoenix',
    'vortex',
    'cyclone',
    'supernova_nova',
    'chrono_collapse',
    'void_cataclysm',
    'quantum_singularity',
    'doomsday_blast',
    'aurora_storm',
    'thunder_matrix',
    'overdrive_apex',
  ]) {
    assert.ok(isValidPixelFxId(pickTdOverheatFx(oh, 1)));
  }

  for (const ev of ['build', 'upgrade', 'wave_start', 'wave_clear', 'boss_spawn', 'victory'] as const) {
    assert.ok(isValidPixelFxId(pickTdMilestoneFx(ev, 2)));
  }

  for (const bKind of [
    'move',
    'castle',
    'capture_light',
    'capture_medium',
    'capture_heavy',
    'check',
    'promotion',
    'victory',
    'draw',
  ] as const) {
    assert.ok(isValidPixelFxId(pickBoardPixelFx(bKind, 3, 'all')));
  }
});

test('PixelFxCanvasEngine enforces concurrency cap, advances loops, and completes one-shots', () => {
  const engine = new PixelFxCanvasEngine({ maxConcurrent: 4 });
  for (let i = 0; i < 6; i++) {
    engine.spawn('impacts/hit-spark', { x: 100 + i * 10, y: 100, priority: 1 });
  }
  assert.equal(engine.activeCount(), 4);

  // Higher priority evicts lowest priority cleanly
  const spawned = engine.spawn('explosions/big-explosion', { x: 200, y: 200, priority: 3 });
  assert.equal(spawned, true);
  assert.equal(engine.activeCount(), 4);

  // Advance until fast one-shots finish
  for (let step = 0; step < 80; step++) {
    engine.update(0.05);
  }
  assert.ok(engine.activeCount() < 4);
  engine.clear();
  assert.equal(engine.activeCount(), 0);
});
