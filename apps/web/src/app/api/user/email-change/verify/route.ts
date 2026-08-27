import { NextResponse } from "next/server";
import { normalizeOtp, OTP_MAX_ATTEMPTS } from "@/lib/auth-otp";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { emailChangeCodeMatches } from "@/server/email-change";
import { sendEmailChangedNotice } from "@/server/email";
import { wouldShareAnInbox } from "@/server/email-identity";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";


// 11.04 Verify New Email Code. The code came from the new inbox, so
// entering it proves the address is reachable — which is the whole of what
// the second step ever proved.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.emailCode, session.user.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = normalizeOtp(typeof body?.code === "string" ? body.code : "");

  const pending = await db
    .selectFrom("emailChangeRequest")
    .selectAll()
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  if (!pending) {
    return NextResponse.json({ error: "Start the change again." }, { status: 404 });
  }
  if (new Date(pending.expiresAt).getTime() < Date.now()) {
    await db.deleteFrom("emailChangeRequest").where("userId", "=", session.user.id).execute();
    return NextResponse.json({ error: "That code expired — start again." }, { status: 410 });
  }
  if (pending.attempts >= OTP_MAX_ATTEMPTS) {
    await db.deleteFrom("emailChangeRequest").where("userId", "=", session.user.id).execute();
    return NextResponse.json(
      { error: "Too many wrong codes — start the change again." },
      { status: 429 },
    );
  }

  if (!emailChangeCodeMatches(code, pending.codeHash)) {
    // Spend the attempt before answering, so a wrong guess costs something
    // even if the caller never reads the response.
    await db
      .updateTable("emailChangeRequest")
      .set({ attempts: pending.attempts + 1 })
      .where("userId", "=", session.user.id)
      .execute();
    return NextResponse.json({ error: "That code isn't right." }, { status: 400 });
  }

  // Re-checked at the moment of the write, not just when the code was
  // sent: someone else can claim that inbox in the fifteen minutes
  // between. Better-Auth's own update hook cannot help here — this write
  // goes through Kysely, not through Better-Auth.
  if (await wouldShareAnInbox(pending.newEmail)) {
    await db.deleteFrom("emailChangeRequest").where("userId", "=", session.user.id).execute();
    return NextResponse.json(
      { error: "That address is now in use on another account." },
      { status: 409 },
    );
  }

  const previousEmail = session.user.email;

  await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("user")
      // Verified by construction: the code was only ever readable from the
      // new inbox.
      .set({ email: pending.newEmail, emailVerified: true, updatedAt: new Date() })
      .where("id", "=", session.user.id)
      .execute();

    await trx.deleteFrom("emailChangeRequest").where("userId", "=", session.user.id).execute();

    // Every other session goes, the same as a password change: moving the
    // address is a security event, and anything still signed in elsewhere
    // predates it.
    await trx
      .deleteFrom("session")
      .where("userId", "=", session.user.id)
      .where("token", "!=", session.session.token)
      .execute();
  });

  // Notification only — the old address is never asked to approve
  // anything. Sent after the commit, and it cannot fail the change: the
  // address has already moved by the time this runs.
  await sendEmailChangedNotice(previousEmail, pending.newEmail);

  return NextResponse.json({ email: pending.newEmail });
}
