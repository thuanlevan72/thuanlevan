import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compactInPlace,
  createLaserBurst,
  evalCubicBezierInto,
  stepLaserBurst,
} from './techGameFx.ts';
import { computeBezierPointAndTangent } from './trafficRouterEngine.ts';

test('evalCubicBezierInto matches computeBezierPointAndTangent coordinates with zero allocation', () => {
  const buf = { x: 0, y: 0 };
  const cases: Array<[number, number, number, number]> = [
    [120, 112, 545, 388], // forward
    [300, 100, 308, 360], // same-column vertical
    [540, 280, 160, 140], // backward
  ];
  for (const [ax, ay, bx, by] of cases) {
    for (const t of [0, 0.25, 0.5, 0.78, 1]) {
      evalCubicBezierInto(ax, ay, bx, by, t, buf);
      const expected = computeBezierPointAndTangent(ax, ay, bx, by, t);
      assert.ok(Math.abs(buf.x - expected.x) < 1e-6);
      assert.ok(Math.abs(buf.y - expected.y) < 1e-6);
    }
  }
});

test('compactInPlace preserves element order and truncates dead items in place', () => {
  const arr = [{ id: 1, life: 0.4 }, { id: 2, life: 0 }, { id: 3, life: 0.2 }, { id: 4, life: -0.1 }];
  const kept = compactInPlace(arr, (item) => item.life > 0);
  assert.equal(kept, 2);
  assert.equal(arr.length, 2);
  assert.deepEqual(
    arr.map((x) => x.id),
    [1, 3]
  );
});

test('createLaserBurst + stepLaserBurst advances cleanly and halts once expired', () => {
  const state = createLaserBurst(200, 300, [
    { tx: 100, ty: 80, isHostage: false },
    { tx: 320, ty: 120, isHostage: true },
  ], 0.4);

  assert.equal(state.active, true);
  assert.equal(state.beams.length, 2);
  assert.ok(state.sparks.length >= 8);

  let ticks = 0;
  while (stepLaserBurst(state, 0.05) && ticks < 50) {
    ticks += 1;
  }

  assert.equal(state.active, false);
  assert.equal(state.beams.length, 0);
  assert.equal(state.sparks.length, 0);
  assert.ok(ticks > 3 && ticks <= 12);
});
