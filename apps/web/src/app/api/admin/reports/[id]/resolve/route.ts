import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { requireAdminSession } from "@/server/admin-auth";
import { deleteCommentRows, deletePostRows, postImageUrls } from "@/server/content-removal";
import { db } from "@/server/db/client";
import { deletePublicObjects } from "@/server/storage";

// Staff-only, independently re-checked here (layer 3 — proxy.ts's /admin
// gate and the page's own check never substitute for this one).
//
// A report decision is now a real action, not just a status flip
// (founder's rule: reports get acted on, and the reporter always learns
// the outcome):
//
//   remove  — the reported comment (with its replies and likes) or article
//             (full cascade + stored images) is DELETED, every open report
//             on that same target is resolved in the same transaction, each
//             reporter gets a `report_resolved` notification, and the
//             content's author gets a `content_removed` notification.
//   dismiss — this one report is closed with no action, and its reporter
//             gets a `report_dismissed` notification, so a rejection is
//             never silent either.
//
// The status transition is an atomic conditional UPDATE, same pattern as
// the verification decide endpoint: a second concurrent decision matches
// zero rows and gets a clean 409 instead of double-processing (or
// double-deleting). Outcome notifications are written with
// actorId = recipient (the deciding admin lives in adminUser, not `user`)
// and render as from "Bookween" — the established decision-notification
// pattern from 0052.
export async function POST(request: Request, { params }: RouteContext<"/api/admin/reports/[id]/resolve">) {
  const admin = await requireAdminSession(request);
  if (!admin.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = (await request.json()) as { action?: unknown };
  if (body.action !== "remove" && body.action !== "dismiss") {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const report = await db
    .selectFrom("report")
    .select(["id", "targetType", "targetId", "reporterId"])
    .where("id", "=", id)
    .executeTakeFirst();
  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  if (body.action === "dismiss") {
    const outcome = await db.transaction().execute(async (trx) => {
      const updated = await trx
        .updateTable("report")
        .set({ status: "dismissed", resolverId: admin.adminId, resolvedAt: new Date() })
        .where("id", "=", id)
        .where("status", "=", "open")
        .returning("id")
        .executeTakeFirst();
      if (!updated) return null;

      // Link the notification back to the reported thing when it still
      // exists, with a short excerpt so the reporter knows which report
      // this outcome answers.
      let excerpt: string | null = null;
      let postId: string | null = null;
      if (report.targetType === "article") {
        const post = await trx
          .selectFrom("post")
          .select(["id", "title"])
          .where("id", "=", report.targetId)
          .executeTakeFirst();
        excerpt = post?.title.slice(0, 140) ?? null;
        postId = post?.id ?? null;
      } else if (report.targetType === "conversation") {
        // Nothing public to excerpt or link to — a private thread has no
        // page, and quoting it back to the reporter in a notification
        // would put someone's messages somewhere they never sent them.
        excerpt = null;
        postId = null;
      } else {
        const comment = await trx
          .selectFrom("comment")
          .select(["postId", "body"])
          .where("id", "=", report.targetId)
          .executeTakeFirst();
        excerpt = comment?.body.slice(0, 140) ?? null;
        postId = comment?.postId ?? null;
      }

      await trx
        .insertInto("notification")
        .values({
          id: uuidv7(),
          recipientId: report.reporterId,
          actorId: report.reporterId,
          type: "report_dismissed",
          postId,
          commentBody: excerpt,
        })
        .execute();
      return updated;
    });

    if (!outcome) {
      return NextResponse.json({ error: "This report was already handled." }, { status: 409 });
    }
    return NextResponse.json({ status: "dismissed" });
  }

  // A conversation report has no content for staff to delete. The real
  // action against someone using messages to harass is on the ACCOUNT
  // (suspend, on /admin/users) — and deleting the thread would destroy
  // the reporter's own evidence along with it. Refused explicitly rather
  // than falling through: the branch below treats any non-comment target
  // as a post, so a conversation id would have matched nothing, deleted
  // nothing, and still told the reporter their report was acted on.
  if (report.targetType === "conversation") {
    return NextResponse.json(
      {
        error:
          "A conversation can't be removed. Suspend the account from Users, then resolve this report.",
      },
      { status: 400 },
    );
  }

  // remove — delete the content, resolve every open report on it, notify
  // everyone involved, all in one transaction. Removal still works when
  // the target has already been deleted (e.g. by its own author): there is
  // nothing left to delete, but the open reports still get resolved and
  // their reporters still hear that the reported content is gone.
  const removal = await db.transaction().execute(async (trx) => {
    const decided = await trx
      .updateTable("report")
      .set({ status: "resolved", resolverId: admin.adminId, resolvedAt: new Date() })
      .where("id", "=", id)
      .where("status", "=", "open")
      .returning("id")
      .executeTakeFirst();
    if (!decided) return null;

    // Everyone else's open report on this exact target is answered by the
    // same removal — resolve them too instead of leaving staff to click
    // through duplicates pointing at content that no longer exists.
    const siblingReports = await trx
      .updateTable("report")
      .set({ status: "resolved", resolverId: admin.adminId, resolvedAt: new Date() })
      .where("targetType", "=", report.targetType)
      .where("targetId", "=", report.targetId)
      .where("status", "=", "open")
      .returning("reporterId")
      .execute();

    let excerpt: string | null = null;
    let authorId: string | null = null;
    // For a removed comment the article survives, so reporter notifications
    // can still link to it; a removed article has nowhere to link.
    let notificationPostId: string | null = null;
    let imageUrls: string[] = [];

    if (report.targetType === "comment") {
      const comment = await trx
        .selectFrom("comment")
        .select(["postId", "authorId", "body"])
        .where("id", "=", report.targetId)
        .executeTakeFirst();
      if (comment) {
        excerpt = comment.body.slice(0, 140);
        authorId = comment.authorId;
        notificationPostId = comment.postId;
        await deleteCommentRows(trx, report.targetId);
      }
    } else {
      const post = await trx
        .selectFrom("post")
        .select(["authorId", "title", "coverImageUrl", "content"])
        .where("id", "=", report.targetId)
        .executeTakeFirst();
      if (post) {
        excerpt = post.title.slice(0, 140);
        authorId = post.authorId;
        imageUrls = postImageUrls(post);
        // Also clears every notification pointing at this post — which is
        // why the outcome notifications below are inserted afterwards.
        await deletePostRows(trx, report.targetId);
      }
    }

    const reporterIds = [
      ...new Set([report.reporterId, ...siblingReports.map((row) => row.reporterId)]),
    ];
    const outcomeNotifications = [
      ...reporterIds.map((reporterId) => ({
        id: uuidv7(),
        recipientId: reporterId,
        actorId: reporterId,
        type: "report_resolved" as const,
        postId: notificationPostId,
        commentBody: excerpt,
      })),
      // The author hears it too — content disappearing silently would just
      // look like a bug to them. Skipped when the author already deleted it
      // themselves (nothing was removed by us), or when the author IS the
      // only reporter (self-report edge; they already get the outcome).
      ...(authorId && !reporterIds.includes(authorId)
        ? [
            {
              id: uuidv7(),
              recipientId: authorId,
              actorId: authorId,
              type: "content_removed" as const,
              postId: notificationPostId,
              commentBody: excerpt,
            },
          ]
        : []),
    ];
    await trx.insertInto("notification").values(outcomeNotifications).execute();

    return { imageUrls };
  });

  if (!removal) {
    return NextResponse.json({ error: "This report was already handled." }, { status: 409 });
  }

  // Storage cleanup after the transaction commits — same reasoning as the
  // author-delete route: the content is already gone from the app, and an
  // orphaned object on a transient storage error is the smaller problem.
  if (removal.imageUrls.length > 0) {
    await deletePublicObjects(removal.imageUrls).catch(() => {});
  }

  return NextResponse.json({ status: "resolved" });
}
