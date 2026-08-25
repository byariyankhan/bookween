import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";

const MAX_REASON_LENGTH = 1000;

// Approve or reject one monetization application — same shape as the
// verification decide endpoint: the conditional
// `UPDATE ... WHERE status = 'pending'` is an atomic compare-and-swap, so
// a double-click or two reviewers racing can't double-process (the loser
// matches zero rows → clean 409). Approval sets `profile.monetizedAt` —
// the field the earnings dashboard and membership gate read — and the
// applicant notification, all in one transaction.
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/monetization/applications/[id]/decide">,
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const { id } = await params;

  const body = (await request.json()) as { decision?: unknown; reason?: unknown };
  if (body.decision !== "approve" && body.decision !== "reject") {
    return NextResponse.json({ error: "decision must be 'approve' or 'reject'." }, { status: 400 });
  }
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (body.decision === "reject" && reason.length === 0) {
    return NextResponse.json(
      { error: "A reason is required to reject an application." },
      { status: 400 },
    );
  }
  if (reason.length > MAX_REASON_LENGTH) {
    return NextResponse.json(
      { error: `Reason must be ${MAX_REASON_LENGTH} characters or fewer.` },
      { status: 400 },
    );
  }

  const newStatus = body.decision === "approve" ? "approved" : "rejected";

  const outcome = await db.transaction().execute(async (trx) => {
    const decided = await trx
      .updateTable("monetizationApplication")
      .set({
        status: newStatus,
        reviewerId: admin.adminId,
        reviewedAt: new Date(),
        decisionReason: reason || null,
      })
      .where("id", "=", id)
      .where("status", "=", "pending")
      .returning(["userId"])
      .executeTakeFirst();

    if (!decided) return null;

    if (newStatus === "approved") {
      await trx
        .updateTable("profile")
        .set({ monetizedAt: new Date() })
        .where("userId", "=", decided.userId)
        .execute();
    }

    // actorId must reference a real `user` row (getNotificationsForUser
    // inner-joins on it) and an admin is no longer a site user — the
    // recipient stands in as their own actor. The old skip-if-self-decide
    // guard is gone with the staff-role system: an admin can't be the
    // applicant anymore.
    await trx
      .insertInto("notification")
      .values({
        id: uuidv7(),
        recipientId: decided.userId,
        actorId: decided.userId,
        type: newStatus === "approved" ? "monetization_approved" : "monetization_rejected",
        postId: null,
        commentBody: null,
      })
      .execute();

    return decided;
  });

  if (!outcome) {
    return NextResponse.json(
      { error: "Application not found or already decided." },
      { status: 409 },
    );
  }

  return NextResponse.json({ status: newStatus });
}
