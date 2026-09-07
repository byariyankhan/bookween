import Redis from "ioredis";
import { NextResponse } from "next/server";
import { clientIpFromHeaders } from "@/lib/client-ip";

// Site-wide request throttling.
//
// Until this existed the ONLY throughput limit anywhere in the app was on the
// dashboard login (admin-auth.ts). Everything else — signup, sign-in, password
// reset, OTP resend, comments, image uploads, messages, follows — could be
// driven at whatever rate a script could manage. That is not a theoretical
// problem: signup at full speed is free account farming, OTP resend at full
// speed spends real money and spams a stranger's inbox, and image upload at
// full speed is a way to fill the disk with someone else's bytes.
//
// WHERE THE COUNTERS LIVE. Redis, which has been provisioned and completely
// unused since the first deploy. Counting in Postgres instead would mean a
// write to the database on every request — and the database is precisely the
// scarce resource a limiter exists to protect, so an attack would still reach
// it. Redis also survives deploys, which matters here: this project ships
// several times a day, and an in-process counter would reset every time.
//
// (The dashboard login keeps its own Postgres-backed lockout and is NOT moved
// here. That decision was deliberate — a Redis outage must not be able to
// either lock every admin out or let an unlimited number of guesses through.)
//
// WHEN REDIS IS UNREACHABLE this falls back to an in-process counter rather
// than to no limit at all. A per-instance limit is weaker than a shared one,
// but "the limiter's dependency is down" is exactly when an attacker would
// like the limits to disappear, so they do not.

const REDIS_URL = process.env.REDIS_URL;

type Bucket = { count: number; resetAt: number };

// Module-level singletons survive Next's dev-mode module reloading only if they
// hang off globalThis; without this, every hot reload would open a new Redis
// connection and reset the local fallback.
const globalForLimiter = globalThis as unknown as {
  __bookweenRedis?: Redis | null;
  __bookweenLocalBuckets?: Map<string, Bucket>;
};

function redisClient(): Redis | null {
  if (globalForLimiter.__bookweenRedis !== undefined) return globalForLimiter.__bookweenRedis;
  if (!REDIS_URL) {
    globalForLimiter.__bookweenRedis = null;
    return null;
  }
  const client = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 1,
    connectTimeout: 1000,
    lazyConnect: false,
    // The offline queue is ON, and that is deliberate. With it off, every
    // request arriving in the ~200ms between process start and the socket
    // becoming writable was rejected outright ("Stream isn't writeable") and
    // silently counted in-process instead — observed on the very first
    // request of a cold start. A container restarting under load is exactly
    // when limits should hold, so those commands wait for the connection
    // instead of being dropped.
    enableOfflineQueue: true,
    // What makes that safe: no command may take longer than this, queued or
    // not. A limiter that hangs is worse than one that gives up, so a slow or
    // dead Redis fails fast and the caller falls through to local counting.
    commandTimeout: 300,
  });
  // ioredis emits 'error' on every failed reconnect attempt; an unhandled one
  // would crash the process. The breaker below decides what to do about it —
  // logging every attempt would bury the log during an outage.
  client.on("error", () => {});
  globalForLimiter.__bookweenRedis = client;
  return client;
}

const localBuckets = (globalForLimiter.__bookweenLocalBuckets ??= new Map<string, Bucket>());

function localHit(key: string, windowMs: number) {
  const now = Date.now();
  const existing = localBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    localBuckets.set(key, { count: 1, resetAt: now + windowMs });
    // Opportunistic pruning: without it a long-lived process accumulates one
    // entry per identity seen, forever.
    if (localBuckets.size > 10_000) {
      for (const [k, v] of localBuckets) if (v.resetAt <= now) localBuckets.delete(k);
    }
    return { count: 1, resetAt: now + windowMs };
  }
  existing.count += 1;
  return { count: existing.count, resetAt: existing.resetAt };
}

/**
 * Is Redis actually answering right now?
 *
 * Lives here because this module owns the only Redis connection in the app —
 * a health check that opened its own would be reporting on a socket nothing
 * else uses. Never throws: an unreachable Redis is a `false`, which is the
 * answer the caller wants, not an exception to handle. `commandTimeout`
 * above bounds how long it can take.
 */
export async function redisReachable(): Promise<boolean> {
  const client = redisClient();
  if (!client) return false;
  try {
    return (await client.ping()) === "PONG";
  } catch {
    return false;
  }
}

export type RateLimitPolicy = {
  /** Distinguishes one limit from another in the key space. */
  name: string;
  /** How many requests are allowed inside the window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
};

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the current window ends (what Retry-After should say). */
  resetSeconds: number;
};

// A failing Redis must cost one slow request, not every request. After a
// failure the limiter stops calling Redis for this long and counts locally;
// the next attempt after the window re-tests it. Without this, an outage would
// add commandTimeout to every single request on the site.
const BREAKER_MS = 10_000;
let breakerOpenUntil = 0;

function redisAvailable(): boolean {
  return Date.now() >= breakerOpenUntil;
}

function tripBreaker(error: unknown) {
  const wasOpen = !redisAvailable();
  breakerOpenUntil = Date.now() + BREAKER_MS;
  // Logged only on the transition, so an outage produces one line per 10s
  // rather than one per request.
  if (!wasOpen) {
    console.error(
      `[rate-limit] redis unavailable, counting in-process for ${BREAKER_MS / 1000}s:`,
      error instanceof Error ? error.message : error,
    );
  }
}

// Fixed window, not a sliding one: it is a single INCR plus an EXPIRE, it
// cannot drift, and its one weakness (up to 2x the limit across a window
// boundary) is irrelevant at the scale these limits are set to. A sliding
// window would cost a sorted set and several commands per request to buy
// precision nobody here needs.
export async function checkRateLimit(
  policy: RateLimitPolicy,
  identity: string,
): Promise<RateLimitResult> {
  const windowMs = policy.windowSeconds * 1000;
  const windowIndex = Math.floor(Date.now() / windowMs);
  const key = `rl:${policy.name}:${identity}:${windowIndex}`;

  const client = redisAvailable() ? redisClient() : null;
  if (client) {
    try {
      // Pipelined so this is one round trip, and EXPIRE is set on every hit
      // (not just the first): if a crash ever left a key without a TTL, that
      // identity would be blocked forever instead of for one window.
      const [[incrErr, count]] = (await client
        .multi()
        .incr(key)
        .expire(key, policy.windowSeconds)
        .exec()) as [[Error | null, number], [Error | null, number]];
      if (incrErr) throw incrErr;
      const used = Number(count);
      return {
        allowed: used <= policy.limit,
        limit: policy.limit,
        remaining: Math.max(0, policy.limit - used),
        resetSeconds: Math.ceil(((windowIndex + 1) * windowMs - Date.now()) / 1000),
      };
    } catch (error) {
      tripBreaker(error);
    }
  }

  const hit = localHit(key, windowMs);
  return {
    allowed: hit.count <= policy.limit,
    limit: policy.limit,
    remaining: Math.max(0, policy.limit - hit.count),
    resetSeconds: Math.ceil((hit.resetAt - Date.now()) / 1000),
  };
}

// The limits themselves. Every one is set far above what a person doing the
// thing by hand could reach, and far below what a script would want — a real
// writer autosaving a draft or posting a comment must never meet one of these.
export const RATE_LIMITS = {
  // --- credentials and email (per IP; these are the ones that cost money,
  // create accounts, or land in a stranger's inbox) ---
  signUp: { name: "signup", limit: 10, windowSeconds: 3600 },
  signIn: { name: "signin", limit: 20, windowSeconds: 300 },
  /** Sending a verification code — a Resend charge and someone's inbox. */
  emailCode: { name: "email-code", limit: 6, windowSeconds: 900 },
  /** Password-reset request: sends mail to an address the requester names. */
  passwordReset: { name: "password-reset", limit: 6, windowSeconds: 3600 },
  /** Everything else under /api/auth (session reads, sign-out, updates). */
  authOther: { name: "auth-other", limit: 120, windowSeconds: 60 },

  // --- content creation (per user) ---
  comment: { name: "comment", limit: 30, windowSeconds: 600 },
  publish: { name: "publish", limit: 15, windowSeconds: 3600 },
  /** Autosave fires ~2s after a keystroke pauses, so this is deliberately high. */
  draftSave: { name: "draft-save", limit: 400, windowSeconds: 600 },
  /** sharp resize + an R2 write: the most expensive thing an account can ask for. */
  upload: { name: "upload", limit: 40, windowSeconds: 3600 },

  // --- social (per user) ---
  message: { name: "message", limit: 90, windowSeconds: 300 },
  conversation: { name: "conversation", limit: 30, windowSeconds: 3600 },
  relationship: { name: "relationship", limit: 100, windowSeconds: 3600 },
  reaction: { name: "reaction", limit: 200, windowSeconds: 600 },
  profileUpdate: { name: "profile-update", limit: 60, windowSeconds: 3600 },
  /** Writer-owned collections: series, service/portfolio items. */
  writerItem: { name: "writer-item", limit: 40, windowSeconds: 3600 },
  /**
   * Anything that touches money: withdrawal requests, payout accounts,
   * joining Rewards. Deliberately the tightest per-user limit here — these
   * are rare, deliberate actions, and a flood of them is either a bug or an
   * attempt to race the balance check.
   */
  money: { name: "money", limit: 20, windowSeconds: 3600 },

  // --- reads that cost real query time (per IP) ---
  search: { name: "search", limit: 90, windowSeconds: 60 },
  /**
   * Paged reads: the next page of the home feed, of a comment thread, of a
   * message thread. Generous — a reader scrolling or a chat polling every
   * few seconds must never meet it — but a limit, so a script cannot page a
   * thread to the end thousands of times a minute.
   */
  browse: { name: "browse", limit: 300, windowSeconds: 60 },
} as const satisfies Record<string, RateLimitPolicy>;

/**
 * Who this request counts against.
 *
 * A signed-in caller is counted by user id, so one person cannot multiply their
 * allowance by changing networks, and a shared office or mobile-carrier NAT
 * does not make strangers share a budget. Anonymous callers are counted by IP —
 * the only identity available. A request with neither is counted under a single
 * shared "unknown" bucket, which is strict on purpose: in production Nginx
 * always sets X-Real-IP, so no real visitor lands there.
 */
export function rateLimitIdentity(request: Request, userId?: string | null): string {
  if (userId) return `u:${userId}`;
  const ip = clientIpFromHeaders(request.headers);
  return ip ? `ip:${ip}` : "unknown";
}

/**
 * Returns a ready-to-send 429 when the caller is over the limit, or null when
 * the request should proceed. Callers do `const limited = await enforce(...);
 * if (limited) return limited;` as their first line.
 */
export async function enforceRateLimit(
  request: Request,
  policy: RateLimitPolicy,
  userId?: string | null,
): Promise<NextResponse | null> {
  const result = await checkRateLimit(policy, rateLimitIdentity(request, userId));
  if (result.allowed) return null;
  return NextResponse.json(
    {
      error: "Too many requests — please slow down and try again shortly.",
      retryAfterSeconds: result.resetSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.max(1, result.resetSeconds)),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
      },
    },
  );
}
