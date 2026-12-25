export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  maxEntries?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

/**
 * Bounded in-memory fixed-window rate limiter with lazy pruning.
 * Designed with a clean interface so a distributed store (e.g. Redis)
 * can replace it later without changing callers.
 */
export class InMemoryRateLimiter {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxEntries: number;
  private lastPrune = 0;

  constructor(options: RateLimitOptions) {
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;
    this.maxEntries = options.maxEntries ?? 10_000;
  }

  check(key: string, now: number = Date.now()): RateLimitResult {
    this.pruneIfNeeded(now);

    const existing = this.store.get(key);

    if (!existing || now >= existing.resetAt) {
      // Enforce hard cap to prevent unbounded memory growth
      if (!existing && this.store.size >= this.maxEntries) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey !== undefined) {
          this.store.delete(oldestKey);
        }
      }

      const resetAt = now + this.windowMs;
      this.store.set(key, { count: 1, resetAt });
      return {
        allowed: true,
        remaining: Math.max(0, this.maxRequests - 1),
        resetAt,
      };
    }

    existing.count += 1;
    const allowed = existing.count <= this.maxRequests;
    return {
      allowed,
      remaining: Math.max(0, this.maxRequests - existing.count),
      resetAt: existing.resetAt,
    };
  }

  reset(): void {
    this.store.clear();
  }

  size(): number {
    return this.store.size;
  }

  private pruneIfNeeded(now: number): void {
    if (now - this.lastPrune < this.windowMs) return;
    this.lastPrune = now;
    for (const [key, entry] of this.store.entries()) {
      if (now >= entry.resetAt) {
        this.store.delete(key);
      }
    }
  }
}

export const defaultRequestLimiter = new InMemoryRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
});

export const authEndpointLimiter = new InMemoryRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
});

export const authRateLimiter = new InMemoryRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
});

export const writeRateLimiter = new InMemoryRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 30,
});
