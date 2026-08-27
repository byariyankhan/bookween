import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getMonetizationAccess, markIntroSeen } from "@/server/monetization-access";

// "Continue to Earnings" on the one-time introduction. Idempotent, so a
// double tap or a retried request does not move the date it was first seen.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // A reader has no introduction to dismiss; letting them mark it seen would
  // mean skipping it if they were verified later.
  const access = await getMonetizationAccess(session.user.id);
  if (!access.isVerifiedPublisher) {
    return NextResponse.json({ error: "Not a verified publisher" }, { status: 403 });
  }

  await markIntroSeen(session.user.id);
  return NextResponse.json({ ok: true });
}
