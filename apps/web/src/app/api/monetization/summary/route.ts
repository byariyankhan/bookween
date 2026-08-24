import { NextResponse } from "next/server";
import { MONETIZATION_MIN_FOLLOWERS, MONETIZATION_MIN_QUALIFIED_VIEWS } from "@/lib/earnings";
import { auth } from "@/server/auth";
import { getMonetizationSummary } from "@/server/earnings";

// The caller's own monetization numbers only — qualified views are private
// to the writer (founder's explicit rule), so there is deliberately no way
// to request anyone else's through this or any other endpoint.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const summary = await getMonetizationSummary(session.user.id);

  return NextResponse.json({
    ...summary,
    // Eligibility thresholds shipped alongside the data so every screen
    // renders the same source of truth (src/lib/earnings.ts). The earnings
    // *rate* is deliberately NOT exposed — per the founder, how the money
    // is counted is internal accounting; users see the resulting dollar
    // amounts only.
    minFollowers: MONETIZATION_MIN_FOLLOWERS,
    minQualifiedViews: MONETIZATION_MIN_QUALIFIED_VIEWS,
  });
}
