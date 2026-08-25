import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  adminUserCount,
  checkLoginLockout,
  clientIpFromHeaders,
  hashPassword,
  recordFailedLogin,
  verifyPassword,
} from "@/server/admin-auth";
import { generateTotpSecret, totpUri } from "@/server/admin-totp";
import { db } from "@/server/db/client";

const MIN_PASSWORD_LENGTH = 10;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SETUP_TTL_MS = 15 * 60 * 1000;

// Step 1 of enrollment, serving two cases through one endpoint:
//
//   * FIRST-RUN CLAIM (no admin exists yet) — the founder sets the email and
//     password here. No password ever passes through anyone else's hands.
//   * ENROLLMENT (an admin exists but has no TOTP secret) — only reachable
//     for an account claimed in the window between the 0052 and 0053 deploys;
//     the existing password must be proven before a secret is issued.
//
// Nothing is written to `adminUser` yet either way. The generated secret sits
// in a short-lived `adminSetup` row until /setup/confirm proves the
// authenticator actually holds it, so abandoning the QR screen can never
// leave an account that cannot log in AND cannot re-run setup.
export async function POST(request: Request) {
  const ip = clientIpFromHeaders(request.headers);

  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  // Same attempt budget as /login — otherwise the enrollment branch would be
  // an unmetered password oracle for an un-enrolled account.
  const lockout = await checkLoginLockout(email, ip);
  if (lockout.locked) {
    return NextResponse.json(
      { error: `Too many attempts. Try again in ${Math.ceil(lockout.retryAfterSeconds / 60)} minute(s).` },
      { status: 429, headers: { "Retry-After": String(lockout.retryAfterSeconds) } },
    );
  }

  const existingAdmins = await adminUserCount();
  let adminUserId: string | null = null;
  let passwordHash: string;

  if (existingAdmins === 0) {
    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` },
        { status: 400 },
      );
    }
    passwordHash = hashPassword(password);
  } else {
    const admin = await db
      .selectFrom("adminUser")
      .select(["id", "passwordHash", "totpSecret"])
      .where("email", "=", email)
      .executeTakeFirst();

    if (!admin || !verifyPassword(password, admin.passwordHash)) {
      await recordFailedLogin(email, ip);
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    if (admin.totpSecret) {
      return NextResponse.json(
        { error: "Two-factor authentication is already set up for this account." },
        { status: 409 },
      );
    }
    adminUserId = admin.id;
    passwordHash = admin.passwordHash;
  }

  await db.deleteFrom("adminSetup").where("expiresAt", "<", new Date()).execute();

  const token = randomBytes(32).toString("hex");
  const totpSecret = generateTotpSecret();
  await db
    .insertInto("adminSetup")
    .values({
      token,
      adminUserId,
      email,
      passwordHash,
      totpSecret,
      expiresAt: new Date(Date.now() + SETUP_TTL_MS),
    })
    .execute();

  const uri = totpUri(email, totpSecret);
  // Rendered on our own server and returned inline. Deliberately never a
  // third-party QR service — that would hand the TOTP secret to someone else.
  const qrDataUrl = await QRCode.toDataURL(uri, { margin: 1, width: 240 });

  return NextResponse.json({
    setupToken: token,
    secret: totpSecret,
    otpauthUri: uri,
    qrDataUrl,
    mode: existingAdmins === 0 ? "claim" : "enroll",
  });
}
