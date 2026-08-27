import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { auth } from "@/server/auth";
import { getMonetizationAccess } from "@/server/monetization-access";

// Who supports this writer. Reads the membership table, which is real and
// currently empty everywhere: there is no way for a reader to pay yet. The
// screen says so rather than pretending, and the day a payment provider is
// wired in, rows appear here with nothing else to change.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const access = await getMonetizationAccess(session.user.id);
  if (!access.isVerifiedPublisher) {
    return NextResponse.json({ error: "Not a verified publisher" }, { status: 403 });
  }

  const rows = await db
    .selectFrom("membership")
    .innerJoin("user", "user.id", "membership.readerId")
    .leftJoin("profile", "profile.userId", "membership.readerId")
    .select([
      "membership.id as id",
      "membership.status as status",
      "membership.priceUsdCents as priceUsdCents",
      "membership.startedAt as startedAt",
      "membership.currentPeriodEnd as currentPeriodEnd",
      "membership.canceledAt as canceledAt",
      "user.name as readerName",
      "user.image as readerImage",
      "profile.code as readerCode",
    ])
    .where("membership.writerId", "=", session.user.id)
    .orderBy("membership.startedAt", "desc")
    .limit(200)
    .execute();

  const active = rows.filter((row) => row.status === "active");

  return NextResponse.json({
    members: rows,
    stats: {
      activeCount: active.length,
      // The writer's CURRENT asking price, which is not necessarily what
      // existing members pay — each membership captured its own price when
      // it started, and recurring below is the sum of those, not a
      // multiplication of this one.
      priceUsdCents: access.membershipPriceUsdCents,
      monthlyRecurringUsdCents: active.reduce((total, row) => total + row.priceUsdCents, 0),
    },
  });
}
