import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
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
