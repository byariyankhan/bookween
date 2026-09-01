import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { getPaymentProvider } from "@/server/payments";

// Starts a membership checkout: validates that this reader may join this
// writer, then asks the provider for a transaction the client can open its
// checkout with. Money itself never touches this route — fulfillment is
// the webhook's job, so a closed tab after payment still activates.

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.money, session.user.id);
  if (limited) return limited;

  const provider = getPaymentProvider();
  if (!provider) {
    return NextResponse.json({ error: "Memberships are not open yet." }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as { writerCode?: unknown } | null;
  const writerCode = typeof body?.writerCode === "string" ? body.writerCode : null;
  if (!writerCode) {
    return NextResponse.json({ error: "Missing writerCode" }, { status: 400 });
  }

  const writer = await db
    .selectFrom("profile")
    .innerJoin("user", "user.id", "profile.userId")
    .select(["user.id as id", "user.name as name", "user.status as status", "profile.membershipPriceUsdCents as priceUsdCents"])
    .where("profile.code", "=", writerCode)
    .executeTakeFirst();

  if (!writer || writer.status !== "active") {
    return NextResponse.json({ error: "Writer not found" }, { status: 404 });
  }
  if (writer.id === session.user.id) {
    return NextResponse.json({ error: "You can't join your own membership." }, { status: 400 });
  }
  if (writer.priceUsdCents === null) {
    return NextResponse.json(
      { error: "This writer hasn't opened memberships." },
      { status: 400 },
    );
  }

  const existing = await db
    .selectFrom("membership")
    .select("id")
    .where("readerId", "=", session.user.id)
    .where("writerId", "=", writer.id)
    .where("status", "=", "active")
    .executeTakeFirst();
  if (existing) {
    return NextResponse.json(
      { error: "You already hold an active membership with this writer." },
      { status: 409 },
    );
  }

  try {
    const checkout = await provider.createMembershipCheckout({
      readerId: session.user.id,
      writerId: writer.id,
      priceUsdCents: writer.priceUsdCents,
      writerName: writer.name,
    });
    return NextResponse.json(checkout);
  } catch (error) {
    console.error("membership checkout creation failed:", error);
    return NextResponse.json(
      { error: "Couldn't start checkout — please try again." },
      { status: 502 },
    );
  }
}
