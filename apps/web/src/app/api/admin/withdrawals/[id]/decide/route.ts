import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";

const MAX_REASON_LENGTH = 1000;

// Approve, reject, fail or mark paid. The conditional UPDATE is the
// compare-and-swap that stops two reviewers — or one double-click — from
// deciding the same request twice: the second call matches zero rows and
// gets a clean 409 instead of quietly re-deciding settled money.
//
// Note what does NOT happen here: no ledger row is written on approval or
// rejection. Reserved money is not a ledger event — the reservation is the
// request's own status, so releasing it is just the status changing. Only
// `paid` is final, and even that writes nothing, because the entries that
// funded it are already in the ledger and Paid out is computed from the
// requests themselves. Adding a "withdrawal" entry as well would count the
// same money twice.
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
  const result = await db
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
    .executeTakeFirst();

  if (Number(result.numUpdatedRows) === 0) {
    return NextResponse.json(
      { error: "That request has already been decided, or cannot move to that state." },
      { status: 409 },
    );
  }

  return NextResponse.json({ ok: true, status: NEXT_STATUS[key] });
}
