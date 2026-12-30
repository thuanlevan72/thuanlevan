import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LIQUID_POINTER_REST_VARS,
  computeLiquidPointerMetrics,
} from './liquidGlassMath.ts';

test('computeLiquidPointerMetrics returns neutral tilt at center of card', () => {
  const rect = { left: 100, top: 200, width: 300, height: 200 };
  const m = computeLiquidPointerMetrics(250, 300, rect);
  assert.equal(m.xPct, '50.0%');
  assert.equal(m.yPct, '50.0%');
  assert.equal(m.rxDeg, '0.00deg');
  assert.equal(m.ryDeg, '0.00deg');
  assert.equal(m.glareAngleDeg, '118.0deg');
  assert.equal(m.sxPx, '0.0px');
  assert.equal(m.syPx, '20.0px');
  assert.equal(m.effectiveMaxTilt, 3.6);
});

test('computeLiquidPointerMetrics computes tactile press-in 3D tilt at corners', () => {
  const rect = { left: 0, top: 0, width: 320, height: 240 };

  const topLeft = computeLiquidPointerMetrics(0, 0, rect);
  assert.equal(topLeft.xPct, '0.0%');
  assert.equal(topLeft.yPct, '0.0%');
  assert.equal(topLeft.rxDeg, '3.60deg');
  assert.equal(topLeft.ryDeg, '-3.60deg');
  assert.equal(topLeft.glareAngleDeg, '94.0deg');
  assert.equal(topLeft.sxPx, '10.0px');
  assert.equal(topLeft.syPx, '28.0px');

  const bottomRight = computeLiquidPointerMetrics(320, 240, rect);
  assert.equal(bottomRight.xPct, '100.0%');
  assert.equal(bottomRight.yPct, '100.0%');
  assert.equal(bottomRight.rxDeg, '-3.60deg');
  assert.equal(bottomRight.ryDeg, '3.60deg');
  assert.equal(bottomRight.glareAngleDeg, '142.0deg');
  assert.equal(bottomRight.sxPx, '-10.0px');
  assert.equal(bottomRight.syPx, '12.0px');
});

test('computeLiquidPointerMetrics clamps out-of-bounds pointer coordinates', () => {
  const rect = { left: 50, top: 50, width: 200, height: 200 };
  const far = computeLiquidPointerMetrics(-500, 999, rect);
  assert.equal(far.xPct, '0.0%');
  assert.equal(far.yPct, '100.0%');
  assert.equal(far.rxDeg, '-3.60deg');
  assert.equal(far.ryDeg, '-3.60deg');
});

test('computeLiquidPointerMetrics dampens tilt angle on medium and large surfaces', () => {
  const medium = computeLiquidPointerMetrics(600, 0, { left: 0, top: 0, width: 600, height: 250 });
  assert.equal(medium.effectiveMaxTilt, 2.592);
  assert.equal(medium.ryDeg, '2.59deg');

  const large = computeLiquidPointerMetrics(900, 0, { left: 0, top: 0, width: 900, height: 400 });
  assert.equal(large.effectiveMaxTilt, 1.512);
  assert.equal(large.ryDeg, '1.51deg');

  const tall = computeLiquidPointerMetrics(400, 600, { left: 0, top: 0, width: 400, height: 600 });
  assert.equal(tall.effectiveMaxTilt, 1.512);
  assert.equal(tall.rxDeg, '-1.51deg');
});

test('computeLiquidPointerMetrics handles zero or negative rect dimensions safely', () => {
  const zero = computeLiquidPointerMetrics(10, 20, { left: 0, top: 0, width: 0, height: 100 });
  assert.equal(zero.effectiveMaxTilt, 0);
  assert.equal(zero.rxDeg, '0.00deg');
  assert.equal(zero.ryDeg, '0.00deg');
  assert.equal(zero.xPct, '50.0%');
  assert.equal(zero.yPct, '18.0%');

  const neg = computeLiquidPointerMetrics(10, 20, { left: 0, top: 0, width: 200, height: -5 });
  assert.equal(neg.effectiveMaxTilt, 0);
});

test('LIQUID_POINTER_REST_VARS resets all 3D CSS properties to neutral values', () => {
  assert.equal(LIQUID_POINTER_REST_VARS['--lg-active'], '0');
  assert.equal(LIQUID_POINTER_REST_VARS['--lg-rx'], '0deg');
  assert.equal(LIQUID_POINTER_REST_VARS['--lg-ry'], '0deg');
  assert.equal(LIQUID_POINTER_REST_VARS['--lg-x'], '50%');
  assert.equal(LIQUID_POINTER_REST_VARS['--lg-y'], '18%');
  assert.equal(LIQUID_POINTER_REST_VARS['--lg-glare-angle'], '118deg');
  assert.equal(LIQUID_POINTER_REST_VARS['--lg-sx'], '0px');
  assert.equal(LIQUID_POINTER_REST_VARS['--lg-sy'], '20px');
});
