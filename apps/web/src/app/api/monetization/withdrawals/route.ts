import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { RESERVING_WITHDRAWAL_STATUSES, spendableUsdCents } from "@/lib/earnings";
import { db } from "@/server/db/client";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { getEarningsBalance, MIN_WITHDRAWAL_USD_CENTS } from "@/server/earnings";
import { getMonetizationAccess } from "@/server/monetization-access";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const requests = await db
    .selectFrom("withdrawalRequest")
    .select(["id", "amountUsdCents", "status", "requestedAt", "reviewedAt", "paidAt", "decisionReason"])
    .where("userId", "=", session.user.id)
    .orderBy("requestedAt", "desc")
    .limit(20)
    .execute();

  return NextResponse.json({ requests });
}

// Requesting a withdrawal. The one endpoint here where being sloppy costs
// real money, so the balance check and the insert happen inside a single
// serializable transaction: two requests fired together must not both see
// the same available balance and both succeed.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const limited = await enforceRateLimit(request, RATE_LIMITS.money, session.user.id);
  if (limited) return limited;

  const access = await getMonetizationAccess(session.user.id);
  if (!access.isVerifiedPublisher) {
    return NextResponse.json({ error: "Not a verified publisher" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    amountUsdCents?: unknown;
    payoutAccountId?: unknown;
  };

  // Whole cents only — see the note in /api/admin/earnings. A fractional
  // amount is a caller bug, and rounding it here would hide that.
  const amount = body.amountUsdCents;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0) {
    return NextResponse.json({ error: "Enter an amount to withdraw." }, { status: 400 });
  }
  if (amount < MIN_WITHDRAWAL_USD_CENTS) {
    return NextResponse.json(
      { error: `The minimum withdrawal is $${(MIN_WITHDRAWAL_USD_CENTS / 100).toFixed(2)}.` },
      { status: 400 },
    );
  }

  // If an account is named it must be the caller's own. Omitting it stays
  // allowed: no payout provider is chosen yet, and refusing the whole
  // request over a field nobody can meaningfully fill would be theatre.
  let payoutAccountId: string | null = null;
  if (typeof body.payoutAccountId === "string" && body.payoutAccountId) {
    const owned = await db
      .selectFrom("payoutAccount")
      .select("id")
      .where("id", "=", body.payoutAccountId)
      .where("userId", "=", session.user.id)
      .executeTakeFirst();
    if (!owned) {
      return NextResponse.json({ error: "Payout account not found." }, { status: 400 });
    }
    payoutAccountId = owned.id;
  }

  const id = uuidv7();

  try {
    const created = await db.transaction().setIsolationLevel("serializable").execute(async (trx) => {
      // Re-read the balance INSIDE the transaction. The value the screen
      // showed is a suggestion; this is the one that decides.
      const now = new Date();
      const entries = await trx
        .selectFrom("earningsEntry")
        .select((eb) =>
          eb.fn
            .coalesce(eb.fn.sum<string>("amountUsdCents"), eb.val("0"))
            .as("available"),
        )
        .where("userId", "=", session.user.id)
        .where((eb) =>
          eb.or([eb("availableAt", "is", null), eb("availableAt", "<=", now)]),
        )
        .executeTakeFirstOrThrow();

      const reserved = await trx
        .selectFrom("withdrawalRequest")
        .select((eb) =>
          eb.fn.coalesce(eb.fn.sum<string>("amountUsdCents"), eb.val("0")).as("reserved"),
        )
        .where("userId", "=", session.user.id)
        // The shared constant, not a second copy of the list. Two statements
        // of which statuses reserve money is one statement too many — the
        // check that decides a payout and the balance the writer was shown
        // have to mean the same thing.
        .where("status", "in", RESERVING_WITHDRAWAL_STATUSES)
        .executeTakeFirstOrThrow();

      const available = spendableUsdCents(Number(entries.available), Number(reserved.reserved));
      if (amount > available) return null;

      await trx
        .insertInto("withdrawalRequest")
        .values({ id, userId: session.user.id, amountUsdCents: amount, payoutAccountId })
        .execute();
      return id;
    });

    if (!created) {
      const balance = await getEarningsBalance(session.user.id);
      return NextResponse.json(
        { error: "That is more than your available balance.", balance },
        { status: 409 },
      );
    }

    return NextResponse.json({ id: created });
  } catch (error) {
    // A serializable conflict means two requests raced and one lost. That is
    // the isolation level doing its job, not a server fault — tell the
    // caller to look again rather than reporting a 500.
    if (isSerializationFailure(error)) {
      return NextResponse.json(
        { error: "Another withdrawal was being created. Check your balance and try again." },
        { status: 409 },
      );
    }
    throw error;
  }
}

// Postgres 40001, surfaced through whatever wrapper the driver used.
function isSerializationFailure(error: unknown): boolean {
  const code = (error as { code?: unknown })?.code;
  return code === "40001";
}
