import { NextResponse } from "next/server";
import {
  clientIpFromHeaders,
  generateRecoveryCodes,
  recoveryCodeRows,
  requireAdminSession,
  stepUpAdmin,
} from "@/server/admin-auth";
import { db } from "@/server/db/client";

// Issue a fresh set of ten recovery codes (Settings → Security), voiding
// every old one in the same transaction. Step-up required — password + a
// live TOTP code (a recovery code also passes, which is deliberate: the
// person who just used their second-to-last code is exactly who needs a
// fresh set). Codes are shown once, like enrollment.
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

  const recoveryCodes = generateRecoveryCodes();
  await db.transaction().execute(async (trx) => {
    await trx.deleteFrom("adminRecoveryCode").where("adminUserId", "=", admin.adminId).execute();
    await trx
      .insertInto("adminRecoveryCode")
      .values(recoveryCodeRows(admin.adminId, recoveryCodes))
      .execute();
  });

  return NextResponse.json({ ok: true, recoveryCodes });
}
