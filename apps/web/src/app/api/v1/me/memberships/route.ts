import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { getMembershipsForReader } from "@/server/membership-access";
import { membershipRowMeta, monthlyTotalUsdCents, nextRenewal } from "@/lib/memberships";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// The writers this reader supports — what /memberships renders.
//
// The three stats are computed here rather than left to the client, because
// they are the page's own arithmetic (`monthlyTotalUsdCents`, `nextRenewal`)
// and two clients computing it separately is how the site and the app come to
// disagree about what someone pays.
//
// `nextRenewal` is null when nothing renews, and the page prints an em dash
// for it. Null travels; a guessed date does not — with no billing periods yet
// it would be the one number on the screen nobody could check.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json(
      { error: "Not authenticated", code: "NOT_AUTHENTICATED" },
      { status: 401 },
    );
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session.user.id);
  if (limited) return limited;

  const memberships = await getMembershipsForReader(session.user.id);
  const renewal = nextRenewal(memberships);

  return NextResponse.json({
    activeCount: memberships.filter((membership) => membership.status === "active").length,
    monthlyTotalUsdCents: monthlyTotalUsdCents(memberships),
    nextRenewalAt: renewal ? renewal.toISOString() : null,
    memberships: memberships.map((membership) => ({
      id: membership.id,
      writerId: membership.writerId,
      writerName: membership.writerName,
      writerImage: membership.writerImage,
      // Null when that writer never got a profile code: the row still shows,
      // it just has nowhere to open — which is what the page does with it.
      writerCode: membership.writerCode,
      writerBadgeSlug: membership.writerBadgeSlug,
      priceUsdCents: membership.priceUsdCents,
      status: membership.status,
      // The second line, in the page's own words: "Renews 4 Oct",
      // "Canceled · access until 4 Oct", "Started October".
      meta: membershipRowMeta(membership),
    })),
  });
}
