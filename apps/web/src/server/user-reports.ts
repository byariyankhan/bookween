import { db } from "@/server/db/client";

// The reporter's own view of their reports — what /reports renders and
// what the report-outcome notifications link to. Same target-resolution
// approach as the staff queue (report-admin.ts) but scoped to the caller
// and carrying only what the reporter themselves may see: their report,
// its status, and the target while it still exists. Never another
// reporter's identity or the staff-side detail.
export type UserReportItem = {
  id: string;
  targetType: "article" | "comment";
  reason: string;
  details: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: Date;
  resolvedAt: Date | null;
  // The reported thing while it still exists — a removed target renders
  // as removed, which for a resolved report is exactly the outcome.
  targetLabel: string | null;
  targetHref: string | null;
};

export async function getReportsForUser(userId: string): Promise<UserReportItem[]> {
  const rows = await db
    .selectFrom("report")
    .select(["id", "targetType", "targetId", "reason", "details", "status", "createdAt", "resolvedAt"])
    .where("reporterId", "=", userId)
    .orderBy("createdAt", "desc")
    .limit(50)
    .execute();
  if (rows.length === 0) return [];

  const articleIds = rows.filter((r) => r.targetType === "article").map((r) => r.targetId);
  const commentIds = rows.filter((r) => r.targetType === "comment").map((r) => r.targetId);
  const [articles, comments] = await Promise.all([
    articleIds.length > 0
      ? db.selectFrom("post").select(["id", "slug", "title"]).where("id", "in", articleIds).execute()
      : Promise.resolve([]),
    commentIds.length > 0
      ? db
          .selectFrom("comment")
          .innerJoin("post", "post.id", "comment.postId")
          .select(["comment.id", "comment.body", "post.slug as postSlug"])
          .where("comment.id", "in", commentIds)
          .execute()
      : Promise.resolve([]),
  ]);
  const articleById = new Map(articles.map((a) => [a.id, a]));
  const commentById = new Map(comments.map((c) => [c.id, c]));

  return rows.map((row) => {
    const target =
      row.targetType === "article" ? articleById.get(row.targetId) : commentById.get(row.targetId);
    return {
      id: row.id,
      targetType: row.targetType as "article" | "comment",
      reason: row.reason,
      details: row.details,
      status: row.status as UserReportItem["status"],
      createdAt: new Date(row.createdAt),
      resolvedAt: row.resolvedAt ? new Date(row.resolvedAt) : null,
      targetLabel: target
        ? row.targetType === "article"
          ? (target as { title: string }).title
          : `"${(target as { body: string }).body.slice(0, 120)}"`
        : null,
      targetHref: target
        ? row.targetType === "article"
          ? `/article/${(target as { slug: string }).slug}`
          : `/article/${(target as { postSlug: string }).postSlug}#comments`
        : null,
    };
  });
}

// Moderation actions taken ON the caller's own content — derived from
// their content_removed notifications (the notification IS the record;
// the removed row itself no longer exists to query).
export type ModerationNotice = { id: string; excerpt: string | null; createdAt: Date };

export async function getModerationNoticesForUser(userId: string): Promise<ModerationNotice[]> {
  const rows = await db
    .selectFrom("notification")
    .select(["id", "commentBody", "createdAt"])
    .where("recipientId", "=", userId)
    .where("type", "=", "content_removed")
    .orderBy("createdAt", "desc")
    .limit(20)
    .execute();
  return rows.map((row) => ({
    id: row.id,
    excerpt: row.commentBody,
    createdAt: new Date(row.createdAt),
  }));
}
