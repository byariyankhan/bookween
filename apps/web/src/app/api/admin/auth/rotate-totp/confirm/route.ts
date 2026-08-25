import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { generateRecoveryCodes, recoveryCodeRows } from "@/server/admin-auth";
import { verifyTotp } from "@/server/admin-totp";
import { db } from "@/server/db/client";

// Step 2 of changing the authenticator: a real code from the NEW device
// proves it holds the pending secret, and only then does one transaction
// swap the secret in, reset the replay guard, and replace ALL recovery
// codes (the old ones covered the old authenticator's loss — keeping them
// alive across a rotation would leave ten valid bypasses whose holder no
// longer needs the retired device). The new codes are returned once, like
// first enrollment.
export async function POST(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  let body: { setupToken?: unknown; code?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const setupToken = typeof body.setupToken === "string" ? body.setupToken : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";

  const pending = await db
    .selectFrom("adminSetup")
    .select(["token", "adminUserId", "totpSecret", "expiresAt"])
    .where("token", "=", setupToken)
    .executeTakeFirst();

  if (!pending || pending.adminUserId !== admin.adminId) {
    return NextResponse.json({ error: "Start the authenticator change again." }, { status: 400 });
  }
  if (new Date(pending.expiresAt) < new Date()) {
    await db.deleteFrom("adminSetup").where("token", "=", setupToken).execute();
    return NextResponse.json(
      { error: "This setup expired — start the authenticator change again." },
      { status: 410 },
    );
  }

  const step = verifyTotp(pending.totpSecret, code, null);
  if (step === null) {
    return NextResponse.json({ error: "That code doesn't match — try again." }, { status: 400 });
  }

  const recoveryCodes = generateRecoveryCodes();

  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("adminUser")
      .set({ totpSecret: pending.totpSecret, totpLastStep: step })
      .where("id", "=", admin.adminId)
      .execute();
    await trx.deleteFrom("adminRecoveryCode").where("adminUserId", "=", admin.adminId).execute();
    await trx
      .insertInto("adminRecoveryCode")
      .values(recoveryCodeRows(admin.adminId, recoveryCodes))
      .execute();
    await trx.deleteFrom("adminSetup").where("token", "=", setupToken).execute();
  });

  return NextResponse.json({ ok: true, recoveryCodes });
}
