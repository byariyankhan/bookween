import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";
import { recordEarnings } from "@/server/earnings";

const MAX_DESCRIPTION = 200;
// A guard rail, not a policy: it exists so a slipped decimal point cannot
// pay someone $50,000 in one click. Raise it deliberately if a real payment
// ever needs to be larger.
const MAX_ABS_USD_CENTS = 500_000;

// Staff write into the ledger: a rewards payment, or an adjustment in
// either direction. This is the only path that creates money, and it always
// leaves the admin's id on the row.
//
// Refunds are deliberately not offered here yet: a refund belongs to a
// membership payment that does not exist until readers can pay, and
// inventing the flow now would mean guessing what it reverses.
export async function POST(request: Request) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const body = (await request.json().catch(() => ({}))) as {
    userId?: unknown;
    kind?: unknown;
    amountUsdCents?: unknown;
    description?: unknown;
  };

  const kind = body.kind;
  if (kind !== "reward" && kind !== "adjustment") {
    return NextResponse.json({ error: "kind must be 'reward' or 'adjustment'." }, { status: 400 });
  }

  const userId = typeof body.userId === "string" ? body.userId : "";
  if (!userId) return NextResponse.json({ error: "Choose a writer." }, { status: 400 });

  // Cents are whole numbers. Truncating a fractional one here would silently
  // move a ledger amount that the caller believed it had sent, so refuse it:
  // this endpoint writes money, and a quiet correction is the wrong kind.
  const amount = body.amountUsdCents;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount === 0) {
    return NextResponse.json({ error: "Enter an amount in whole cents." }, { status: 400 });
  }
  if (Math.abs(amount) > MAX_ABS_USD_CENTS) {
    return NextResponse.json({ error: "That amount is unusually large — refused." }, { status: 400 });
  }
  // A reward is a payment; only an adjustment may take money back.
  if (kind === "reward" && amount < 0) {
    return NextResponse.json({ error: "A reward cannot be negative." }, { status: 400 });
  }

  // Optional (founder's rule, 2026-09-01): left empty, the server writes
  // the line — the ledger's own rule that a description is never free text
  // from nobody still holds, it is just this route's text instead of the
  // admin's. Dated so two months' rewards never read as one.
  const typedDescription = typeof body.description === "string" ? body.description.trim() : "";
  if (typedDescription.length > MAX_DESCRIPTION) {
    return NextResponse.json(
      { error: `Keep the description under ${MAX_DESCRIPTION} characters — the writer sees it.` },
      { status: 400 },
    );
  }
  const monthLabel = new Date().toLocaleString("en-US", { month: "long", year: "numeric" });
  const description =
    typedDescription ||
    (kind === "reward" ? `Bookween Reward — ${monthLabel}` : `Balance adjustment — ${monthLabel}`);

  // The recipient must exist and be a verified publisher: money must not be
  // creatable for a deleted account or a reader.
  const recipient = await db
    .selectFrom("profile")
    .select(["userId", "verifiedCategory"])
    .where("userId", "=", userId)
    .executeTakeFirst();
  if (!recipient?.verifiedCategory) {
    return NextResponse.json(
      { error: "That account is not a verified publisher." },
      { status: 400 },
    );
  }

  await recordEarnings({
    id: uuidv7(),
    userId,
    kind,
    amountUsdCents: amount,
    description,
    createdByAdminId: admin.adminId,
  });

  return NextResponse.json({ ok: true });
}
