import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from './apiRateLimiter.ts';

test('createRateLimiter enforces sliding window limit and resets cleanly after windowMs', () => {
  const limiter = createRateLimiter({ windowMs: 10_000, maxRequests: 3 });

  const r1 = limiter.check('1.2.3.4', 1000);
  const r2 = limiter.check('1.2.3.4', 2000);
  const r3 = limiter.check('1.2.3.4', 3000);
  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 2);
  assert.equal(r2.remaining, 1);
  assert.equal(r3.remaining, 0);

  const r4 = limiter.check('1.2.3.4', 4000);
  assert.equal(r4.allowed, false);
  assert.equal(r4.remaining, 0);
  assert.ok(r4.retryAfterSec >= 1);

  // Separate client key is independent
  assert.equal(limiter.check('5.6.7.8', 4000).allowed, true);

  // After oldest request ages out (> 10_000ms), slot frees up
  const r5 = limiter.check('1.2.3.4', 11_001);
  assert.equal(r5.allowed, true);
});
