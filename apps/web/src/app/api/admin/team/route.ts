import { NextResponse } from "next/server";
import {
  clientIpFromHeaders,
  createAdminUser,
  requireAdminSession,
  stepUpAdmin,
} from "@/server/admin-auth";
import { db } from "@/server/db/client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 10;

// Team & Access: add a dashboard admin. Until this existed, the only way to
// get a second admin was SQL on the VPS — the one-time setup form 409s
// forever once any adminUser row exists.
//
// The flow deliberately reuses the login page's existing enrollment
// machinery instead of inventing a parallel one: this endpoint creates the
// account with a TEMPORARY password and NO authenticator (totpSecret null).
// The new person signs in at the dashboard with that temporary password,
// gets the mandatory-2FA enrollment screen (403 needsEnrollment → QR →
// confirm → their own recovery codes), and only then holds a session. The
// inviter never sees the new admin's authenticator secret or recovery
// codes; the temporary password is the only thing that passes between them,
// and the invitee should change it in Settings after first login.
//
// Creating an admin is the most sensitive action the dashboard has, so a
// session cookie alone is NOT enough: the caller must step-up (re-prove
// their password + a live second factor), same as every Security-card
// action — a stolen cookie cannot mint itself a colleague.
export async function POST(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  let body: { password?: unknown; code?: unknown; email?: unknown; tempPassword?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : "";
  const code = typeof body.code === "string" ? body.code : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const tempPassword = typeof body.tempPassword === "string" ? body.tempPassword : "";

  const stepUp = await stepUpAdmin(admin.adminId, password, code, clientIpFromHeaders(request.headers));
  if (!stepUp.ok) {
    return NextResponse.json(
      { error: stepUp.error },
      {
        status: stepUp.status,
        headers: stepUp.retryAfterSeconds
          ? { "Retry-After": String(stepUp.retryAfterSeconds) }
          : undefined,
      },
    );
  }

  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address for the new admin." }, { status: 400 });
  }
  if (tempPassword.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { error: `The temporary password must be at least ${MIN_PASSWORD_LENGTH} characters.` },
      { status: 400 },
    );
  }

  const existing = await db
    .selectFrom("adminUser")
    .select("id")
    .where("email", "=", email)
    .executeTakeFirst();
  if (existing) {
    return NextResponse.json({ error: "An admin with this email already exists." }, { status: 409 });
  }

  try {
    await createAdminUser(email, tempPassword);
  } catch (error) {
    // The unique email index backstops the check above against a race.
    if ((error as { code?: string }).code === "23505") {
      return NextResponse.json({ error: "An admin with this email already exists." }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({ ok: true, email });
}
