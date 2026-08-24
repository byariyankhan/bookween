import { NextResponse } from "next/server";
import {
  EARNINGS_BDT_PER_1000_QUALIFIED_VIEWS,
  MONETIZATION_MIN_FOLLOWERS,
  MONETIZATION_MIN_QUALIFIED_VIEWS,
} from "@/lib/earnings";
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
    // Config shipped alongside the data so every screen renders the same
    // single source of truth (src/lib/earnings.ts) — the founder updates
    // the rate there, and everything follows.
    ratePer1000Bdt: EARNINGS_BDT_PER_1000_QUALIFIED_VIEWS,
    minFollowers: MONETIZATION_MIN_FOLLOWERS,
    minQualifiedViews: MONETIZATION_MIN_QUALIFIED_VIEWS,
  });
}
