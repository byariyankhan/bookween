import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  clientIpFromHeaders,
  hashPassword,
  requireAdminSession,
  stepUpAdmin,
} from "@/server/admin-auth";
import { db } from "@/server/db/client";

const MIN_PASSWORD_LENGTH = 10;

// Change the dashboard password (Settings → Security). Requires the
// session AND a step-up re-proof of the current password + a second
// factor, so a stolen cookie can't rotate the credentials. Every other
// session is revoked in the same transaction — only the session that made
// the change survives.
export async function POST(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  let body: { currentPassword?: unknown; code?: unknown; newPassword?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return NextResponse.json(
      { error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.` },
      { status: 400 },
    );
  }

  const stepUp = await stepUpAdmin(
    admin.adminId,
    currentPassword,
    code,
    clientIpFromHeaders(request.headers),
  );
  if (!stepUp.ok) {
    return NextResponse.json({ error: stepUp.error }, { status: stepUp.status });
  }

  const currentToken = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value ?? "";

  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("adminUser")
      .set({ passwordHash: hashPassword(newPassword) })
      .where("id", "=", admin.adminId)
      .execute();
    await trx
      .deleteFrom("adminSession")
      .where("adminUserId", "=", admin.adminId)
      .where("token", "!=", currentToken)
      .execute();
  });

  return NextResponse.json({ ok: true });
}
