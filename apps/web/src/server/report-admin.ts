import { db } from "@/server/db/client";

export type ReportStatus = "open" | "resolved" | "dismissed";

export type AdminReportListItem = {
  id: string;
  targetType: "article" | "comment";
  targetId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: Date;
  reporterName: string;
  // Where staff can actually look at the reported thing: the article's
  // real URL, or for a comment its article's URL (comments have no page of
  // their own) — null when the target has since been deleted.
  targetHref: string | null;
  targetLabel: string;
};

// Shared by the /admin/reports page and any future API consumer — same
// pattern as verification-admin.ts.
export async function listReports(status: ReportStatus): Promise<AdminReportListItem[]> {
  const rows = await db
    .selectFrom("report")
    .innerJoin("user", "user.id", "report.reporterId")
    .select([
      "report.id",
      "report.targetType",
      "report.targetId",
      "report.reason",
      "report.details",
      "report.status",
      "report.createdAt",
      "user.name as reporterName",
    ])
    .where("report.status", "=", status)
    .orderBy("report.createdAt", "asc")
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
    if (row.targetType === "article") {
      const article = articleById.get(row.targetId);
      return {
        ...row,
        createdAt: new Date(row.createdAt),
        targetHref: article ? `/article/${article.slug}` : null,
        targetLabel: article ? article.title : "(article deleted)",
      };
    }
    const comment = commentById.get(row.targetId);
    return {
      ...row,
      createdAt: new Date(row.createdAt),
      targetHref: comment ? `/article/${comment.postSlug}#comments` : null,
      targetLabel: comment ? `Comment: "${comment.body.slice(0, 80)}"` : "(comment deleted)",
    };
  });
}
