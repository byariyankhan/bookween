import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  generateRecoveryCodes,
  recoveryCodeRows,
} from "@/server/admin-auth";
import { verifyTotp } from "@/server/admin-totp";
import { db } from "@/server/db/client";

// Step 2 of enrollment: the authenticator proves it holds the secret, and
// only then does the account come into existence (first-run claim) or gain
// its second factor (enrollment). Account creation, the TOTP secret, and the
// recovery codes are written in one transaction so a partial failure can't
// leave an admin who can log in but has no way back if they lose the phone.
export async function POST(request: Request) {
  let body: { setupToken?: unknown; code?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const setupToken = typeof body.setupToken === "string" ? body.setupToken : "";
  const code = typeof body.code === "string" ? body.code : "";
  if (!setupToken || !code) {
    return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app." }, { status: 400 });
  }

  const pending = await db
    .selectFrom("adminSetup")
    .selectAll()
    .where("token", "=", setupToken)
    .where("expiresAt", ">", new Date())
    .executeTakeFirst();

  if (!pending) {
    return NextResponse.json(
      { error: "This setup session expired. Start again.", expired: true },
      { status: 410 },
    );
  }

  const step = verifyTotp(pending.totpSecret, code, null);
  if (step === null) {
    return NextResponse.json({ error: "That code isn't right. Check your app and try again." }, { status: 401 });
  }

  const recoveryCodes = generateRecoveryCodes();

  const adminUserId = await db.transaction().execute(async (trx) => {
    let id: string;

    if (pending.adminUserId) {
      id = pending.adminUserId;
      await trx
        .updateTable("adminUser")
        .set({ totpSecret: pending.totpSecret, totpLastStep: step })
        .where("id", "=", id)
        .execute();
    } else {
      // Re-check inside the transaction: two people opening the setup screen
      // at the same moment must not both create a "first" admin.
      const alreadyClaimed = await trx
        .selectFrom("adminUser")
        .select("id")
        .executeTakeFirst();
      if (alreadyClaimed) return null;

      id = uuidv7();
      await trx
        .insertInto("adminUser")
        .values({
          id,
          email: pending.email,
          passwordHash: pending.passwordHash,
          totpSecret: pending.totpSecret,
          totpLastStep: step,
        })
        .execute();
    }

    // Replace any codes from an earlier enrollment — one live set at a time.
    await trx.deleteFrom("adminRecoveryCode").where("adminUserId", "=", id).execute();
    await trx.insertInto("adminRecoveryCode").values(recoveryCodeRows(id, recoveryCodes)).execute();
    await trx.deleteFrom("adminSetup").where("token", "=", setupToken).execute();

    return id;
  });

  if (!adminUserId) {
    return NextResponse.json({ error: "Setup is already complete." }, { status: 409 });
  }

  const session = await createAdminSession(adminUserId);

  const response = NextResponse.json({ ok: true, recoveryCodes });
  response.cookies.set(ADMIN_SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expiresAt,
  });
  return response;
}
