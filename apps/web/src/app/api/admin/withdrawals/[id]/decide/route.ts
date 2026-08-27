import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";
import { formatUsdCents } from "@/lib/earnings";

const MAX_REASON_LENGTH = 1000;

// Approve, reject, fail or mark paid. The conditional UPDATE is the
// compare-and-swap that stops two reviewers — or one double-click — from
// deciding the same request twice: the second call matches zero rows and
// gets a clean 409 instead of quietly re-deciding settled money.
//
// Approval and rejection write no ledger row, and should not: reserved
// money is not a movement, it is the request's own status, so releasing it
// is just the status changing.
//
// `paid` is different, and getting this wrong is how a writer withdraws the
// same money twice. An available balance is the ledger minus what is
// RESERVED, and reserved means `requested` or `approved` only. The moment a
// request becomes `paid` it stops reserving — so unless the payout is
// recorded as a negative ledger entry here, the amount returns to spendable
// and can be withdrawn again, forever. The entry and the status change go
// in one transaction: paying without deducting, or deducting twice, are
// both worse than failing.
const NEXT_STATUS = {
  approve: "approved",
  reject: "rejected",
  fail: "failed",
  paid: "paid",
} as const;

// What each decision may act on. A rejected request cannot become paid, and
// a paid one is finished.
const ALLOWED_FROM: Record<keyof typeof NEXT_STATUS, ("requested" | "approved")[]> = {
  approve: ["requested"],
  reject: ["requested", "approved"],
  fail: ["approved"],
  paid: ["approved"],
};

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/withdrawals/[id]/decide">,
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { decision?: unknown; reason?: unknown };
  const decision = body.decision;
  if (typeof decision !== "string" || !(decision in NEXT_STATUS)) {
    return NextResponse.json(
      { error: "decision must be one of: approve, reject, fail, paid." },
      { status: 400 },
    );
  }
  const key = decision as keyof typeof NEXT_STATUS;

  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  // A writer whose withdrawal is refused is owed an explanation, and staff
  // are the only ones who can give it.
  if ((key === "reject" || key === "fail") && reason.length === 0) {
    return NextResponse.json({ error: "Give a reason." }, { status: 400 });
  }
  if (reason.length > MAX_REASON_LENGTH) {
    return NextResponse.json({ error: "That reason is too long." }, { status: 400 });
  }

  const now = new Date();
  const decided = await db.transaction().execute(async (trx) => {
    // The conditional UPDATE ... RETURNING is both the compare-and-swap and
    // the source of the amount to deduct: taking the amount from the row we
    // actually transitioned means a concurrent decision cannot leave us
    // writing a ledger entry for a request we did not move.
    const row = await trx
      .updateTable("withdrawalRequest")
      .set({
        status: NEXT_STATUS[key],
        reviewedAt: now,
        reviewerId: admin.adminId,
        decisionReason: reason || null,
        paidAt: key === "paid" ? now : null,
      })
      .where("id", "=", id)
      .where("status", "in", ALLOWED_FROM[key])
      .returning(["userId", "amountUsdCents"])
      .executeTakeFirst();

    if (!row) return null;

    if (key === "paid") {
      await trx
        .insertInto("earningsEntry")
        .values({
          id: uuidv7(),
          userId: row.userId,
          kind: "withdrawal",
          // Negative: money leaving. `amountUsdCents` on the request is
          // positive, and the sign is applied here rather than stored, so a
          // request row always reads as the amount someone asked for.
          amountUsdCents: -row.amountUsdCents,
          description: `Withdrawal paid — ${formatUsdCents(row.amountUsdCents)}`,
          availableAt: null,
          createdByAdminId: admin.adminId,
          createdAt: now,
        })
        .execute();
    }

    return row;
  });

  if (!decided) {
    return NextResponse.json(
      { error: "That request has already been decided, or cannot move to that state." },
      { status: 409 },
    );
  }

  return NextResponse.json({ ok: true, status: NEXT_STATUS[key] });
}
