import { beforeAll, describe, expect, it } from "vitest";

// The limiter is exercised here with no REDIS_URL, which is exactly its
// degraded mode: when Redis is unreachable it counts in-process rather than
// letting the limits disappear. "The dependency is down" is precisely when
// an attacker would like them gone, so this path is worth pinning.
//
// The module reads REDIS_URL once at import time, so the variable is removed
// before the dynamic import rather than after.
type RateLimitModule = typeof import("@/server/rate-limit");
let mod: RateLimitModule;

beforeAll(async () => {
  delete process.env.REDIS_URL;
  mod = await import("@/server/rate-limit");
});

// Each test uses its own identity: the fallback counters are module-level,
// so shared identities would make tests depend on execution order.
const identity = (name: string) => `test:${name}:${Math.random()}`;

describe("checkRateLimit (in-process fallback)", () => {
  it("allows exactly the budget, then refuses", async () => {
    const policy = { name: "unit-a", limit: 3, windowSeconds: 60 };
    const who = identity("budget");

    const results = [];
    for (let i = 0; i < 4; i++) results.push(await mod.checkRateLimit(policy, who));

    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
  });

  it("counts each identity separately", async () => {
    const policy = { name: "unit-b", limit: 1, windowSeconds: 60 };
    const first = await mod.checkRateLimit(policy, identity("alone-1"));
    const second = await mod.checkRateLimit(policy, identity("alone-2"));
    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
  });

  it("counts each policy separately, so a comment does not spend a signup budget", async () => {
    const who = identity("shared");
    const a = await mod.checkRateLimit({ name: "unit-c1", limit: 1, windowSeconds: 60 }, who);
    const b = await mod.checkRateLimit({ name: "unit-c2", limit: 1, windowSeconds: 60 }, who);
    expect(a.allowed).toBe(true);
    expect(b.allowed).toBe(true);
  });

  it("reports remaining budget and a reset that is inside the window", async () => {
    const policy = { name: "unit-d", limit: 5, windowSeconds: 60 };
    const result = await mod.checkRateLimit(policy, identity("headers"));
    expect(result.limit).toBe(5);
    expect(result.remaining).toBe(4);
    expect(result.resetSeconds).toBeGreaterThan(0);
    expect(result.resetSeconds).toBeLessThanOrEqual(60);
  });

  it("never reports negative remaining once over the limit", async () => {
    const policy = { name: "unit-e", limit: 1, windowSeconds: 60 };
    const who = identity("negative");
    await mod.checkRateLimit(policy, who);
    await mod.checkRateLimit(policy, who);
    const third = await mod.checkRateLimit(policy, who);
    expect(third.remaining).toBe(0);
  });
});

describe("rateLimitIdentity", () => {
  const request = (headers: Record<string, string> = {}) =>
    new Request("https://bookween.com/api/thing", { headers });

  it("counts a signed-in caller by account, not by network", async () => {
    // Otherwise one person multiplies their allowance by changing networks.
    expect(mod.rateLimitIdentity(request({ "x-real-ip": "203.0.113.7" }), "user-1")).toBe("u:user-1");
  });

  it("counts an anonymous caller by IP", async () => {
    expect(mod.rateLimitIdentity(request({ "x-real-ip": "203.0.113.7" }))).toBe("ip:203.0.113.7");
  });

  it("puts an unidentifiable caller in one strict shared bucket", async () => {
    // In production Nginx always sets X-Real-IP, so no real visitor lands here.
    expect(mod.rateLimitIdentity(request())).toBe("unknown");
  });

  it("gives the same account the same identity from a different IP", async () => {
    const a = mod.rateLimitIdentity(request({ "x-real-ip": "203.0.113.7" }), "user-1");
    const b = mod.rateLimitIdentity(request({ "x-real-ip": "198.51.100.9" }), "user-1");
    expect(a).toBe(b);
  });
});

describe("enforceRateLimit", () => {
  const request = () => new Request("https://bookween.com/api/thing", { headers: { "x-real-ip": "203.0.113.7" } });

  it("returns null while the caller is within budget", async () => {
    const policy = { name: "unit-f", limit: 2, windowSeconds: 60 };
    expect(await mod.enforceRateLimit(request(), policy, identity("ok"))).toBeNull();
  });

  it("answers 429 with headers a client can actually act on", async () => {
    const policy = { name: "unit-g", limit: 1, windowSeconds: 60 };
    const who = identity("over");
    await mod.enforceRateLimit(request(), policy, who);
    const limited = await mod.enforceRateLimit(request(), policy, who);

    expect(limited).not.toBeNull();
    expect(limited?.status).toBe(429);
    // A 429 with no Retry-After is a dead end for the caller.
    expect(Number(limited?.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(limited?.headers.get("x-ratelimit-limit")).toBe("1");
    expect(limited?.headers.get("x-ratelimit-remaining")).toBe("0");
  });
});

describe("RATE_LIMITS policies", () => {
  it("are all positive and well formed", () => {
    for (const [key, policy] of Object.entries(mod.RATE_LIMITS)) {
      expect(policy.name, key).toMatch(/^[a-z-]+$/);
      expect(policy.limit, key).toBeGreaterThan(0);
      expect(policy.windowSeconds, key).toBeGreaterThan(0);
    }
  });

  it("use distinct key names, so two limits cannot share one counter", () => {
    const names = Object.values(mod.RATE_LIMITS).map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("keep the credential limits tighter than the ordinary browsing one", () => {
    // Signing up and asking for a verification code cost real money and
    // land in someone else's inbox; reading a session does not.
    const perHour = (p: { limit: number; windowSeconds: number }) => (p.limit / p.windowSeconds) * 3600;
    expect(perHour(mod.RATE_LIMITS.signUp)).toBeLessThan(perHour(mod.RATE_LIMITS.authOther));
    expect(perHour(mod.RATE_LIMITS.emailCode)).toBeLessThan(perHour(mod.RATE_LIMITS.authOther));
    expect(perHour(mod.RATE_LIMITS.passwordReset)).toBeLessThan(perHour(mod.RATE_LIMITS.authOther));
  });

  it("leave autosave generous enough that a real writer never meets it", () => {
    // Autosave fires ~2s after a keystroke pause; anything under roughly one
    // save per two seconds would interrupt someone genuinely writing.
    const perSecond = mod.RATE_LIMITS.draftSave.limit / mod.RATE_LIMITS.draftSave.windowSeconds;
    expect(perSecond).toBeGreaterThan(0.5);
  });
});
