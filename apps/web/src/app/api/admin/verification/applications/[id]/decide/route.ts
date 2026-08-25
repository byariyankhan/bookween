import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";
import { logVerificationAudit } from "@/server/verification-audit";

const MAX_REASON_LENGTH = 1000;

// Approve or reject one application. Everything here runs inside a single
// transaction — the conditional `UPDATE ... WHERE status = 'pending'` is
// itself an atomic compare-and-swap (Postgres takes a row lock for the
// statement's duration), so it's what actually stops two reviewers (or one
// reviewer double-clicking) from processing the same application twice: the
// second call's `UPDATE` simply matches zero rows and the route returns a
// clean 409 instead of silently re-deciding something already decided.
// `profile.verifiedCategory` and the applicant notification are written in
// the same transaction so a decision and its real-world effects can't end
// up split across a partial failure.
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/verification/applications/[id]/decide">,
) {
  const staff = await requireAdminSession(request);
  if (!staff.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: staff.status });
  }

  const { id } = await params;

  const body = (await request.json()) as { decision?: unknown; reason?: unknown };
  if (body.decision !== "approve" && body.decision !== "reject") {
    return NextResponse.json({ error: "decision must be 'approve' or 'reject'." }, { status: 400 });
  }
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (body.decision === "reject" && reason.length === 0) {
    return NextResponse.json({ error: "A reason is required to reject an application." }, { status: 400 });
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
      .updateTable("verificationApplication")
      .set({
        status: newStatus,
        reviewerId: staff.adminId,
        reviewedAt: new Date(),
        decisionReason: reason || null,
      })
      .where("id", "=", id)
      .where("status", "=", "pending")
      .returning(["userId", "category"])
      .executeTakeFirst();

    if (!decided) return null;

    if (newStatus === "approved") {
      await trx
        .updateTable("profile")
        .set({ verifiedCategory: decided.category })
        .where("userId", "=", decided.userId)
        .execute();

      // Deliberately NOT dissolved on approval (founder's refinement):
      // existing friendships survive becoming a writer — the rule only
      // blocks NEW requests sent TO a writer.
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
        type: newStatus === "approved" ? "verification_approved" : "verification_rejected",
      })
      .execute();

    return decided;
  });

  if (!outcome) {
    return NextResponse.json(
      { error: "This application was already decided." },
      { status: 409 },
    );
  }

  await logVerificationAudit({
    applicationId: id,
    actorId: staff.adminId,
    action: newStatus === "approved" ? "approved" : "rejected",
    detail: reason || null,
  });

  return NextResponse.json({ status: newStatus });
}
