import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  pruneExpiredAdminSessions,
  verifyPassword,
} from "@/server/admin-auth";
import { db } from "@/server/db/client";

// One generic message for every failure mode — wrong email and wrong
// password are indistinguishable from outside, and a small fixed delay on
// failure blunts credential-stuffing without real rate-limit infrastructure.
const GENERIC_ERROR = "Invalid email or password.";
const FAILURE_DELAY_MS = 400;

async function failed() {
  await new Promise((resolve) => setTimeout(resolve, FAILURE_DELAY_MS));
  return NextResponse.json({ error: GENERIC_ERROR }, { status: 401 });
}

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return failed();
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return failed();
  }

  const admin = await db
    .selectFrom("adminUser")
    .select(["id", "passwordHash"])
    .where("email", "=", email)
    .executeTakeFirst();

  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return failed();
  }

  await pruneExpiredAdminSessions();
  const session = await createAdminSession(admin.id);

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expiresAt,
  });
  return response;
}
