import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  clientIpFromHeaders,
  requireAdminSession,
  stepUpAdmin,
} from "@/server/admin-auth";
import { generateTotpSecret, totpUri } from "@/server/admin-totp";
import { db } from "@/server/db/client";

const SETUP_TTL_MS = 15 * 60 * 1000;

// Step 1 of changing the authenticator (Settings → Security — the path
// for a new phone). Step-up first: current password + a code from the OLD
// authenticator, or a recovery code when the old phone is gone. Exactly
// like first enrollment, NOTHING on adminUser changes here — the new
// secret waits in a short-lived adminSetup row until /rotate-totp/confirm
// proves the new device really holds it, so abandoning the QR screen
// leaves the old authenticator fully working.
export async function POST(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  let body: { currentPassword?: unknown; code?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const stepUp = await stepUpAdmin(
    admin.adminId,
    typeof body.currentPassword === "string" ? body.currentPassword : "",
    typeof body.code === "string" ? body.code.trim() : "",
    clientIpFromHeaders(request.headers),
  );
  if (!stepUp.ok) {
    return NextResponse.json({ error: stepUp.error }, { status: stepUp.status });
  }

  const adminRow = await db
    .selectFrom("adminUser")
    .select(["passwordHash"])
    .where("id", "=", admin.adminId)
    .executeTakeFirstOrThrow();

  await db.deleteFrom("adminSetup").where("expiresAt", "<", new Date()).execute();

  const token = randomBytes(32).toString("hex");
  const totpSecret = generateTotpSecret();
  await db
    .insertInto("adminSetup")
    .values({
      token,
      adminUserId: admin.adminId,
      email: stepUp.email,
      passwordHash: adminRow.passwordHash,
      totpSecret,
      expiresAt: new Date(Date.now() + SETUP_TTL_MS),
    })
    .execute();

  const uri = totpUri(stepUp.email, totpSecret);
  // Rendered on our own server — never a third-party QR service, which
  // would hand the new secret to someone else.
  const qrDataUrl = await QRCode.toDataURL(uri, { margin: 1, width: 240 });

  return NextResponse.json({ setupToken: token, secret: totpSecret, otpauthUri: uri, qrDataUrl });
}
