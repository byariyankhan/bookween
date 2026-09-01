import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { cancelMembership } from "@/server/membership-access";

// 08.11's one action. Cancelling needs no payment provider — it stops
// future renewals of a row this app already owns — so it is real now,
// which matters: cancelling has to exist before joining does, not after.
//
// Anchored to the caller's own reader id inside the UPDATE, so this cannot
// be pointed at someone else's membership, and to a still-active row, so a
// double submit is a 404 rather than a second `canceledAt` stamp.
export async function POST(
  request: Request,
  context: RouteContext<"/api/memberships/[id]/cancel">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.money, session.user.id);
  if (limited) return limited;

  const { id } = await context.params;
  const outcome = await cancelMembership(session.user.id, id);
  if (outcome === "not_found") {
    return NextResponse.json(
      { error: "That membership isn't active on your account." },
      { status: 404 },
    );
  }
  if (outcome === "provider_failed") {
    // The provider still bills this subscription, so nothing was marked
    // canceled locally — a success here would be a lie that keeps charging.
    return NextResponse.json(
      { error: "Couldn't reach the payment provider — please try again." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
