import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { OTP_LENGTH } from "@/lib/auth-otp";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { hashEmailChangeCode } from "@/server/email-change";
import { sendEmailChangeCodeEmail } from "@/server/email";
import { wouldShareAnInbox } from "@/server/email-identity";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

const CODE_TTL_MINUTES = 15;

// 11.03 Change Email, step one. Founder's flow: the current password, then
// a code to the NEW address. The address the account is leaving is told
// afterwards (see the verify route) but is never asked to approve
// anything.
//
// The password is what a stolen session cannot supply, and it is checked
// through Better-Auth's own server-scoped /verify-password rather than
// anything hand-rolled.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // The email-send budget, not the profile one: this puts a message in
  // somebody's inbox and costs real money per send.
  const limited = await enforceRateLimit(request, RATE_LIMITS.emailCode, session.user.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => null)) as
    | { newEmail?: unknown; password?: unknown }
    | null;
  const newEmail = typeof body?.newEmail === "string" ? body.newEmail.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(newEmail)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (newEmail === session.user.email.toLowerCase()) {
    return NextResponse.json(
      { error: "That's already the address on this account." },
      { status: 400 },
    );
  }
  if (password.length === 0) {
    return NextResponse.json({ error: "Enter your current password." }, { status: 400 });
  }

  const verified = await auth.api
    .verifyPassword({ body: { password }, headers: request.headers })
    .catch(() => null);
  if (!verified?.status) {
    return NextResponse.json({ error: "That password isn't right." }, { status: 401 });
  }

  // One real inbox, one account — the same rule signup enforces, applied
  // here too. Answers success either way: a different reply would turn
  // this into a way to ask the site who has an account.
  if (!(await wouldShareAnInbox(newEmail))) {
    const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
    const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60_000);

    // One pending change per account: asking again replaces the last one,
    // so an unused code cannot still complete a change that was abandoned.
    await db
      .insertInto("emailChangeRequest")
      .values({ userId: session.user.id, newEmail, codeHash: hashEmailChangeCode(code), expiresAt, attempts: 0 })
      .onConflict((oc) =>
        oc.column("userId").doUpdateSet({
          newEmail,
          codeHash: hashEmailChangeCode(code),
          expiresAt,
          attempts: 0,
        }),
      )
      .execute();

    await sendEmailChangeCodeEmail(newEmail, code);
  }

  return NextResponse.json({ sent: true, newEmail });
}
