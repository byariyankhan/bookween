import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { getMonetizationAccess, joinRewards } from "@/server/monetization-access";

// "Join Bookween Rewards".
//
// Joining is an opt-in, not an application: there is no queue and nothing to
// approve. Eligibility is the same verification that opened monetization at
// all, and what a writer actually receives is decided per rewards run
// against signals that are deliberately not published.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.money, session.user.id);
  if (limited) return limited;

  const access = await getMonetizationAccess(session.user.id);
  if (!access.isVerifiedPublisher) {
    return NextResponse.json(
      { error: "Bookween Rewards is for verified publishers." },
      { status: 403 },
    );
  }

  await joinRewards(session.user.id);
  return NextResponse.json({ ok: true });
}
