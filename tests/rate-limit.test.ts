import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter } from "../lib/rate-limit";

describe("InMemoryRateLimiter", () => {
  it("allows requests up to maxRequests and blocks excess within the window", () => {
    const limiter = new InMemoryRateLimiter({
      windowMs: 1000,
      maxRequests: 2,
    });

    const t0 = 10_000;
    expect(limiter.check("ip-1", t0).allowed).toBe(true);
    expect(limiter.check("ip-1", t0 + 100).allowed).toBe(true);
    expect(limiter.check("ip-1", t0 + 200).allowed).toBe(false);
    // Different key is unaffected
    expect(limiter.check("ip-2", t0 + 200).allowed).toBe(true);
  });

  it("resets after the window elapses", () => {
    const limiter = new InMemoryRateLimiter({
      windowMs: 1000,
      maxRequests: 1,
    });

    const t0 = 10_000;
    expect(limiter.check("ip-1", t0).allowed).toBe(true);
    expect(limiter.check("ip-1", t0 + 500).allowed).toBe(false);
    expect(limiter.check("ip-1", t0 + 1001).allowed).toBe(true);
  });

  it("enforces maxEntries cap so memory stays bounded", () => {
    const limiter = new InMemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 5,
      maxEntries: 3,
    });

    const t0 = 10_000;
    limiter.check("a", t0);
    limiter.check("b", t0);
    limiter.check("c", t0);
    limiter.check("d", t0);

    expect(limiter.size()).toBeLessThanOrEqual(3);
  });
});
