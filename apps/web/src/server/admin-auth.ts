import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import net from "node:net";
import { headers as nextHeaders } from "next/headers";
import { uuidv7 } from "uuidv7";
import { db } from "@/server/db/client";

// The dashboard's own authentication (founder's call, 2026-08-25): admin
// access is a fully separate email/password system with its own tables
// (adminUser/adminSession, 0052_admin_auth.ts) — no Better-Auth, no link to
// any site `user` account. A site session, whatever its role, never grants
// dashboard access; an admin session never grants site access. This module
// is the whole system: password hashing, session issue/verify, and the
// require* gates every /admin page, /api/admin route, and proxy.ts call.

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const ADMIN_SESSION_COOKIE = "admin_session";

export type AdminCheckResult =
  | { ok: true; adminId: string; email: string }
  | { ok: false; status: 401 };

// scrypt with a per-password random salt, stored as "saltHex:hashHex".
// node:crypto only — no new dependency for one credential pair.
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function createAdminUser(email: string, password: string): Promise<{ id: string; email: string }> {
  const id = uuidv7();
  const normalized = email.trim().toLowerCase();
  await db
    .insertInto("adminUser")
    .values({ id, email: normalized, passwordHash: hashPassword(password) })
    .execute();
  return { id, email: normalized };
}

export async function adminUserCount(): Promise<number> {
  const row = await db
    .selectFrom("adminUser")
    .select(({ fn }) => fn.countAll<string>().as("count"))
    .executeTakeFirst();
  return Number(row?.count ?? 0);
}

export async function createAdminSession(adminUserId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insertInto("adminSession").values({ token, adminUserId, expiresAt }).execute();
  return { token, expiresAt };
}

export async function deleteAdminSession(token: string): Promise<void> {
  await db.deleteFrom("adminSession").where("token", "=", token).execute();
}

// Opportunistic cleanup — no cron infrastructure exists, so expired rows
// are pruned whenever someone logs in (same on-demand pattern as the feed
// score refresh).
export async function pruneExpiredAdminSessions(): Promise<void> {
  await db.deleteFrom("adminSession").where("expiresAt", "<", new Date()).execute();
}

function tokenFromCookieHeader(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === ADMIN_SESSION_COOKIE) {
      const value = part.slice(eq + 1).trim();
      return value.length > 0 ? value : null;
    }
  }
  return null;
}

async function checkAdmin(headers: Headers): Promise<AdminCheckResult> {
  const token = tokenFromCookieHeader(headers.get("cookie"));
  if (!token) {
    return { ok: false, status: 401 };
  }

  const row = await db
    .selectFrom("adminSession")
    .innerJoin("adminUser", "adminUser.id", "adminSession.adminUserId")
    .select(["adminUser.id as adminId", "adminUser.email as email"])
    .where("adminSession.token", "=", token)
    .where("adminSession.expiresAt", ">", new Date())
    .executeTakeFirst();

  if (!row) {
    return { ok: false, status: 401 };
  }

  return { ok: true, adminId: row.adminId, email: row.email };
}

// For every /api/admin/* route — independent of proxy.ts's route-level gate
// and each page's own gate below; none of the three layers trusts that
// another already ran.
export async function requireAdminSession(request: Request): Promise<AdminCheckResult> {
  return checkAdmin(request.headers);
}

// For the /admin server-component pages — same check, via next/headers,
// since a page component doesn't receive a Request object.
export async function requireAdminPage(): Promise<AdminCheckResult> {
  return checkAdmin(await nextHeaders());
}


// ---------------------------------------------------------------------------
// Brute-force lockout
// ---------------------------------------------------------------------------
// /admin/login is reachable from the open internet, so the password+TOTP pair
// needs an attempt budget or it can simply be sprayed. Backed by a real table
// rather than Redis: Redis is provisioned but unused by this app, and putting
// login on it would mean deciding whether a Redis outage locks every admin out
// (fail-closed) or lets everyone through (fail-open). A DB row has neither
// problem and matches the per-feature DB-count caps already used for uploads,
// reports and tickets.

const LOCKOUT_WINDOW_MINUTES = 15;
// Per submitted email: five wrong tries and that email is frozen for the rest
// of the window, whether or not an account by that name exists.
const MAX_EMAIL_FAILURES = 5;
// Per source IP, across every email: stops one host from spraying a list of
// guessed addresses to stay under the per-email budget.
const MAX_IP_FAILURES = 20;

export type LockoutState = { locked: false } | { locked: true; retryAfterSeconds: number };

// The caller's real IP. Nginx overwrites `X-Real-IP` from the socket address
// in production, so it can't be spoofed there; the X-Forwarded-For fallback
// takes the LAST entry (the one our proxy appended), never the
// client-editable first one. Same rule as src/server/crawler-verify.ts, kept
// local so admin auth doesn't pull in that module's DNS machinery.
export function clientIpFromHeaders(headers: Headers): string | null {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && net.isIP(realIp)) return realIp;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const last = forwarded.split(",").at(-1)?.trim();
    if (last && net.isIP(last)) return last;
  }
  return null;
}

function windowStart(): Date {
  return new Date(Date.now() - LOCKOUT_WINDOW_MINUTES * 60 * 1000);
}

// Locked when EITHER budget is spent. The retry hint is derived from the
// oldest failure still inside the window — once it ages out, the count drops
// back below the limit and the lock lifts on its own. No unlock job needed.
export async function checkLoginLockout(email: string, ip: string | null): Promise<LockoutState> {
  const since = windowStart();

  let query = db
    .selectFrom("adminLoginAttempt")
    .select(["email", "ip", "createdAt"])
    .where("createdAt", ">", since);

  query = ip
    ? query.where((eb) => eb.or([eb("email", "=", email), eb("ip", "=", ip)]))
    : query.where("email", "=", email);

  const attempts = await query.execute();
  if (attempts.length === 0) return { locked: false };

  const emailAttempts = attempts.filter((attempt) => attempt.email === email);
  const ipAttempts = ip ? attempts.filter((attempt) => attempt.ip === ip) : [];

  const breached =
    emailAttempts.length >= MAX_EMAIL_FAILURES
      ? emailAttempts
      : ipAttempts.length >= MAX_IP_FAILURES
        ? ipAttempts
        : null;
  if (!breached) return { locked: false };

  const oldest = breached.reduce(
    (min, attempt) => Math.min(min, new Date(attempt.createdAt).getTime()),
    Number.POSITIVE_INFINITY,
  );
  const unlocksAt = oldest + LOCKOUT_WINDOW_MINUTES * 60 * 1000;
  return { locked: true, retryAfterSeconds: Math.max(1, Math.ceil((unlocksAt - Date.now()) / 1000)) };
}

export async function recordFailedLogin(email: string, ip: string | null): Promise<void> {
  await db
    .insertInto("adminLoginAttempt")
    .values({ id: uuidv7(), email, ip })
    .execute();
}

// A successful sign-in clears that email's failures so a legitimate admin who
// fumbled a few codes doesn't stay one typo away from a lockout. IP-scoped
// rows from other emails are left alone — those are somebody else's spray.
export async function clearLoginFailures(email: string): Promise<void> {
  await db.deleteFrom("adminLoginAttempt").where("email", "=", email).execute();
}

// Opportunistic cleanup of rows past the window (same on-demand pattern as
// pruneExpiredAdminSessions — this app has no cron).
export async function pruneLoginAttempts(): Promise<void> {
  await db.deleteFrom("adminLoginAttempt").where("createdAt", "<", windowStart()).execute();
}

// ---------------------------------------------------------------------------
// Recovery codes
// ---------------------------------------------------------------------------
// Mandatory 2FA without a break-glass path just moves the lockout risk from
// "someone guesses the password" to "the founder drops their phone". Ten
// single-use codes, shown once at enrollment.

const RECOVERY_CODE_COUNT = 10;
const RECOVERY_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no look-alikes

// SHA-256 rather than scrypt: these are server-generated 50-bit random
// strings, so the slow-KDF rationale (making low-entropy human passwords
// expensive to crack offline) doesn't apply, and a plain digest keeps the
// lookup a single indexed query instead of a scan-and-compare over ten rows.
export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(normalizeRecoveryCode(code)).digest("hex");
}

function normalizeRecoveryCode(code: string): string {
  return code.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function randomRecoveryCode(): string {
  const bytes = randomBytes(10);
  const body = Array.from(bytes, (byte) => RECOVERY_CODE_ALPHABET[byte % RECOVERY_CODE_ALPHABET.length]).join("");
  return `${body.slice(0, 5)}-${body.slice(5)}`;
}

export function generateRecoveryCodes(): string[] {
  return Array.from({ length: RECOVERY_CODE_COUNT }, randomRecoveryCode);
}

export function recoveryCodeRows(adminUserId: string, codes: string[]) {
  return codes.map((code) => ({
    id: uuidv7(),
    adminUserId,
    codeHash: hashRecoveryCode(code),
  }));
}

// Spends one unused code, atomically — the `usedAt is null` predicate lives
// in the UPDATE's own WHERE clause, so two concurrent uses of the same code
// can't both succeed (the loser matches zero rows).
export async function consumeRecoveryCode(adminUserId: string, code: string): Promise<boolean> {
  const normalized = normalizeRecoveryCode(code);
  if (normalized.length === 0) return false;

  const spent = await db
    .updateTable("adminRecoveryCode")
    .set({ usedAt: new Date() })
    .where("adminUserId", "=", adminUserId)
    .where("codeHash", "=", hashRecoveryCode(normalized))
    .where("usedAt", "is", null)
    .returning("id")
    .executeTakeFirst();

  return Boolean(spent);
}

export async function countUnusedRecoveryCodes(adminUserId: string): Promise<number> {
  const row = await db
    .selectFrom("adminRecoveryCode")
    .select(({ fn }) => fn.countAll<string>().as("count"))
    .where("adminUserId", "=", adminUserId)
    .where("usedAt", "is", null)
    .executeTakeFirst();
  return Number(row?.count ?? 0);
}

// Step-up re-authentication for sensitive settings actions (change
// password, rotate the authenticator, regenerate recovery codes — Figma
// 478:395's Security card). A valid session cookie alone is NOT enough for
// these: the caller must re-prove the password AND a second factor (a live
// TOTP code, which is burned against replay exactly like login, or a
// recovery code), so a stolen session can't quietly take over the account.
// Failures spend the same lockout budget as login — otherwise this would
// be an unmetered password oracle for anyone holding a session cookie.
export type StepUpResult =
  | { ok: true; email: string }
  | { ok: false; status: 401 | 429; error: string; retryAfterSeconds?: number };

export async function stepUpAdmin(
  adminId: string,
  password: string,
  code: string,
  ip: string | null,
): Promise<StepUpResult> {
  const { verifyTotp } = await import("@/server/admin-totp");

  const admin = await db
    .selectFrom("adminUser")
    .select(["id", "email", "passwordHash", "totpSecret", "totpLastStep"])
    .where("id", "=", adminId)
    .executeTakeFirst();
  if (!admin) {
    return { ok: false, status: 401, error: "Invalid password or code." };
  }

  const lockout = await checkLoginLockout(admin.email, ip);
  if (lockout.locked) {
    return {
      ok: false,
      status: 429,
      error: `Too many failed attempts. Try again in ${Math.ceil(lockout.retryAfterSeconds / 60)} minute(s).`,
      retryAfterSeconds: lockout.retryAfterSeconds,
    };
  }

  const fail = async (): Promise<StepUpResult> => {
    await recordFailedLogin(admin.email, ip);
    return { ok: false, status: 401, error: "Invalid password or code." };
  };

  if (!password || !verifyPassword(password, admin.passwordHash)) {
    return fail();
  }

  if (!admin.totpSecret) {
    // Un-enrolled accounts can't exist past first login anymore; refuse
    // rather than letting password-only authorize a security change.
    return fail();
  }

  const lastStep = admin.totpLastStep === null ? null : Number(admin.totpLastStep);
  const step = verifyTotp(admin.totpSecret, code, lastStep);
  if (step !== null) {
    await db.updateTable("adminUser").set({ totpLastStep: step }).where("id", "=", admin.id).execute();
  } else if (!(await consumeRecoveryCode(admin.id, code))) {
    return fail();
  }

  await clearLoginFailures(admin.email);
  return { ok: true, email: admin.email };
}
