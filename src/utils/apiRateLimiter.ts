export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export interface RateLimiter {
  check: (key: string, nowMs?: number) => RateLimitResult;
  size: () => number;
}

/**
 * Pure sliding-window in-memory rate limiter with lazy pruning to prevent memory growth.
 */
export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const windowMs = Math.max(1000, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);
  const buckets = new Map<string, number[]>();
  let lastPruneMs = 0;

  const prune = (now: number) => {
    if (now - lastPruneMs < windowMs && buckets.size < 2000) return;
    lastPruneMs = now;
    const cutoff = now - windowMs;
    for (const [k, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        buckets.delete(k);
      } else {
        buckets.set(k, fresh);
      }
    }
  };

  return {
    check(key: string, nowMs: number = Date.now()): RateLimitResult {
      prune(nowMs);
      const cutoff = nowMs - windowMs;
      const prev = buckets.get(key) ?? [];
      const active = prev.filter((t) => t > cutoff);

      if (active.length >= maxRequests) {
        const oldest = active[0] ?? nowMs;
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
        buckets.set(key, active);
        return { allowed: false, remaining: 0, retryAfterSec };
      }

      active.push(nowMs);
      buckets.set(key, active);
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - active.length),
        retryAfterSec: 0,
      };
    },
    size() {
      return buckets.size;
    },
  };
}
