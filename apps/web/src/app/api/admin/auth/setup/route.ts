import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  adminUserCount,
  createAdminSession,
  createAdminUser,
} from "@/server/admin-auth";

const MIN_PASSWORD_LENGTH = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// First-run claim: creates the FIRST admin account, then permanently 409s.
// The founder opens the dashboard right after deploy and sets their own
// credentials here — no password ever passes through anyone else's hands.
// The small window between deploy and claim is an accepted risk, flagged to
// the founder: claim immediately.
export async function POST(request: Request) {
  const existing = await adminUserCount();
  if (existing > 0) {
    return NextResponse.json({ error: "Setup is already complete." }, { status: 409 });
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` },
      { status: 400 },
    );
  }

  const admin = await createAdminUser(email, password);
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
