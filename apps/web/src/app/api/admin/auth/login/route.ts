import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  checkLoginLockout,
  clearLoginFailures,
  clientIpFromHeaders,
  consumeRecoveryCode,
  countUnusedRecoveryCodes,
  createAdminSession,
  pruneExpiredAdminSessions,
  pruneLoginAttempts,
  recordFailedLogin,
  verifyPassword,
} from "@/server/admin-auth";
import { verifyTotp } from "@/server/admin-totp";
import { db } from "@/server/db/client";

// One generic message for every failure mode — wrong email, wrong password
// and wrong code are indistinguishable from outside, so this endpoint can't
// be used to enumerate admin addresses. A small fixed delay on failure blunts
// online guessing; the real brake is the lockout in admin-auth.ts.
const GENERIC_ERROR = "Invalid email, password, or code.";
const FAILURE_DELAY_MS = 400;

export async function POST(request: Request) {
  const ip = clientIpFromHeaders(request.headers);

  let body: { email?: unknown; password?: unknown; code?: unknown };
  try {
    body = await request.json();
  } catch {
    return failed("", ip);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (!email || !password) {
    return failed(email, ip);
  }

  const lockout = await checkLoginLockout(email, ip);
  if (lockout.locked) {
    const minutes = Math.ceil(lockout.retryAfterSeconds / 60);
    return NextResponse.json(
      { error: `Too many failed attempts. Try again in ${minutes} minute(s).` },
      { status: 429, headers: { "Retry-After": String(lockout.retryAfterSeconds) } },
    );
  }

  const admin = await db
    .selectFrom("adminUser")
    .select(["id", "email", "passwordHash", "totpSecret", "totpLastStep"])
    .where("email", "=", email)
    .executeTakeFirst();

  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return failed(email, ip);
  }

  // Only reachable for an account claimed between the 0052 and 0053 deploys.
  // Telling a correct password that enrollment is pending is a small oracle,
  // but it's the only way to route that account to setup, and the state ends
  // the moment they enroll. Everyone else must pass the second factor.
  if (!admin.totpSecret) {
    return NextResponse.json(
      { error: "Two-factor authentication must be set up before you can sign in.", needsEnrollment: true },
      { status: 403 },
    );
  }

  if (!code) {
    return failed(email, ip);
  }

  const lastStep = admin.totpLastStep === null ? null : Number(admin.totpLastStep);
  const step = verifyTotp(admin.totpSecret, code, lastStep);

  if (step !== null) {
    // Burn the step so the same code can't be replayed inside its window.
    await db
      .updateTable("adminUser")
      .set({ totpLastStep: step })
      .where("id", "=", admin.id)
      .execute();
  } else if (!(await consumeRecoveryCode(admin.id, code))) {
    return failed(email, ip);
  }

  await Promise.all([clearLoginFailures(email), pruneExpiredAdminSessions(), pruneLoginAttempts()]);
  const session = await createAdminSession(admin.id);
  const recoveryCodesLeft = await countUnusedRecoveryCodes(admin.id);

  const response = NextResponse.json({ ok: true, usedRecoveryCode: step === null, recoveryCodesLeft });
  response.cookies.set(ADMIN_SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expiresAt,
  });
  return response;
}

async function failed(email: string, ip: string | null) {
  if (email) {
    await recordFailedLogin(email, ip);
  }
  await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
  return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
}
