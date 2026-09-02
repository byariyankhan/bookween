import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { getPaymentProvider } from "@/server/payments";

// 08.12 Update Payment Method. Starts a provider session for re-collecting
// the card a subscription renews on. The card never reaches Bookween — the
// provider collects it in its own UI, exactly as at checkout — so this
// returns the same opaque handle the client already knows how to open.
//
// Anchored to the caller's own membership row: the subscription id is
// looked up FROM the session, never accepted from the request, so nobody
// can open a payment-method session against someone else's subscription.

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.money, session.user.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => null)) as { membershipId?: unknown } | null;
  const membershipId = typeof body?.membershipId === "string" ? body.membershipId : null;
  if (!membershipId) {
    return NextResponse.json({ error: "Missing membershipId" }, { status: 400 });
  }

  const membership = await db
    .selectFrom("membership")
    .select(["provider", "providerRef"])
    .where("id", "=", membershipId)
    .where("readerId", "=", session.user.id)
    .executeTakeFirst();
  if (!membership) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!membership.providerRef) {
    return NextResponse.json(
      { error: "This membership has no payment method on file." },
      { status: 400 },
    );
  }

  const provider = getPaymentProvider();
  if (!provider || provider.name !== membership.provider) {
    return NextResponse.json({ error: "Payments are unavailable right now." }, { status: 503 });
  }
  if (!provider.createPaymentMethodUpdate) {
    // A rail with no such concept. Stated rather than faked — the screen
    // renders the honest version of this instead of a dead button.
    return NextResponse.json(
      { error: "This payment provider manages cards on its own side." },
      { status: 501 },
    );
  }

  try {
    const session_ = await provider.createPaymentMethodUpdate(membership.providerRef);
    return NextResponse.json(session_);
  } catch (error) {
    console.error("payment method update session failed:", error);
    return NextResponse.json(
      { error: "Couldn't open the payment page — please try again." },
      { status: 502 },
    );
  }
}
