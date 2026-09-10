import { NextResponse } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { db } from "@/server/db/client";
import { logVerificationAudit } from "@/server/verification-audit";

const MAX_REASON_LENGTH = 1000;

// Take writing access away from a verified writer, or give it back.
//
// `profile.verifiedCategory` IS the permission — every writing surface reads
// it fresh per request (server/writer-gate.ts), so clearing it stops the next
// keystroke rather than the next sign-in: the editor closes, drafts refuse to
// save, and publishing is refused. Nothing already published is touched, and
// that is deliberate: removing someone's permission to write is not the same
// decision as removing what they wrote, and the moderation tools that DO
// remove an article are separate.
//
// Restoring puts back the category their most recent APPROVED application was
// for, rather than letting an admin invent one. If they never had an approved
// application there is nothing to restore and this refuses, which is the same
// answer as "they were never a writer".
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/users/[id]/writing">,
) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Not authorized" }, { status: admin.status });
  }

  const { id } = await params;

  const body = (await request.json().catch(() => ({}))) as {
    action?: unknown;
    reason?: unknown;
  };
  if (body.action !== "revoke" && body.action !== "restore") {
    return NextResponse.json(
      { error: "action must be 'revoke' or 'restore'." },
      { status: 400 },
    );
  }

  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  // The same rule suspension follows: the destructive direction needs a
  // reason, and it is written down. A permission removed with no recorded
  // why is a support ticket nobody can answer six months later.
  if (body.action === "revoke" && reason.length === 0) {
    return NextResponse.json(
      { error: "A reason is required to remove writing access." },
      { status: 400 },
    );
  }
  if (reason.length > MAX_REASON_LENGTH) {
    return NextResponse.json(
      { error: `Reason must be ${MAX_REASON_LENGTH} characters or fewer.` },
      { status: 400 },
    );
  }

  const profile = await db
    .selectFrom("profile")
    .select(["userId", "verifiedCategory"])
    .where("userId", "=", id)
    .executeTakeFirst();
  if (!profile) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  if (body.action === "revoke") {
    if (profile.verifiedCategory === null) {
      return NextResponse.json(
        { error: "This account has no writing access to remove." },
        { status: 409 },
      );
    }

    // Conditional on the value we read, so two admins pressing at once do
    // not both count as the revocation — the second matches no row.
    const updated = await db
      .updateTable("profile")
      .set({ verifiedCategory: null })
      .where("userId", "=", id)
      .where("verifiedCategory", "=", profile.verifiedCategory)
      .returning("userId")
      .executeTakeFirst();
    if (!updated) {
      return NextResponse.json(
        { error: "This account has no writing access to remove." },
        { status: 409 },
      );
    }

    await logVerificationAudit({
      actorId: admin.adminId,
      action: "writing_revoked",
      // The category is part of the record: restoring later has to put back
      // the same permission, and "was a writer" is not specific enough.
      detail: `${profile.verifiedCategory}: ${reason}`,
    });

    return NextResponse.json({ verifiedCategory: null });
  }

  if (profile.verifiedCategory !== null) {
    return NextResponse.json(
      { error: "This account already has writing access." },
      { status: 409 },
    );
  }

  const approved = await db
    .selectFrom("verificationApplication")
    .select("category")
    .where("userId", "=", id)
    .where("status", "=", "approved")
    .orderBy("reviewedAt", "desc")
    .limit(1)
    .executeTakeFirst();
  if (!approved) {
    return NextResponse.json(
      {
        error:
          "This account has no approved application to restore. They can apply for verification.",
      },
      { status: 409 },
    );
  }

  await db
    .updateTable("profile")
    .set({ verifiedCategory: approved.category })
    .where("userId", "=", id)
    .execute();

  await logVerificationAudit({
    actorId: admin.adminId,
    action: "writing_restored",
    detail: reason ? `${approved.category}: ${reason}` : approved.category,
  });

  return NextResponse.json({ verifiedCategory: approved.category });
}
