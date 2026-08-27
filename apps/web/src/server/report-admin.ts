import { publicArticleUrl } from "@/lib/public-site";
import { db } from "@/server/db/client";

export type ReportStatus = "open" | "resolved" | "dismissed";

export const REPORTS_PAGE_SIZE = 10;

// How much of a reported thread staff see. Enough to judge a pattern,
// bounded so a report never becomes a window onto a whole relationship.
export const CONVERSATION_REPORT_MESSAGE_CAP = 20;

export type AdminReportListItem = {
  id: string;
  targetType: "article" | "comment" | "conversation";
  targetId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: Date;
  reporterId: string;
  reporterName: string;
  reporterEmail: string;
  reporterImage: string | null;
  // Where staff can actually look at the reported thing: the article's
  // real URL, or for a comment its article's URL (comments have no page of
  // their own) — null when the target has since been deleted. ABSOLUTE
  // public-site URLs (lib/public-site.ts): the dashboard runs on its own
  // host, where a relative /article/... link resolves against
  // dashboard.bookween.com and dead-ends (founder report).
  targetHref: string | null;
  targetLabel: string;
  // A longer look at the reported thing for the detail drawer (Figma
  // 390:199): the comment's full body, or the article's title + stored
  // excerpt. Real content, capped, never a fabricated passage.
  targetExcerpt: string;
};

// Shared by the /admin/reports page and any future API consumer — same
// pattern as verification-admin.ts. Paginated since the dashboard redesign;
// open reports oldest-first (a queue), decided newest-first (a history).
export async function listReports(
  status: ReportStatus,
  page = 1,
): Promise<{ reports: AdminReportListItem[]; total: number }> {
  const safePage = Math.max(1, page);
  const base = db.selectFrom("report").where("report.status", "=", status);

  const [rows, counted] = await Promise.all([
    base
      .innerJoin("user", "user.id", "report.reporterId")
      .select([
        "report.id",
        "report.targetType",
        "report.targetId",
        "report.reason",
        "report.details",
        "report.status",
        "report.createdAt",
        "user.id as reporterId",
        "user.name as reporterName",
        "user.email as reporterEmail",
        "user.image as reporterImage",
      ])
      .orderBy("report.createdAt", status === "open" ? "asc" : "desc")
      .limit(REPORTS_PAGE_SIZE)
      .offset((safePage - 1) * REPORTS_PAGE_SIZE)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as("count")).executeTakeFirst(),
  ]);

  const total = Number(counted?.count ?? 0);
  if (rows.length === 0) return { reports: [], total };

  const articleIds = rows.filter((r) => r.targetType === "article").map((r) => r.targetId);
  const commentIds = rows.filter((r) => r.targetType === "comment").map((r) => r.targetId);
  const conversationIds = rows
    .filter((r) => r.targetType === "conversation")
    .map((r) => r.targetId);

  const [articles, comments, conversationMessages] = await Promise.all([
    articleIds.length > 0
      ? db
          .selectFrom("post")
          .select(["id", "slug", "title", "excerpt"])
          .where("id", "in", articleIds)
          .execute()
      : Promise.resolve([]),
    commentIds.length > 0
      ? db
          .selectFrom("comment")
          .innerJoin("post", "post.id", "comment.postId")
          .select(["comment.id", "comment.body", "post.slug as postSlug"])
          .where("comment.id", "in", commentIds)
          .execute()
      : Promise.resolve([]),
    // A reported conversation has no page and no excerpt of its own — the
    // reportable thing IS the exchange. Staff get the last few messages
    // with sender names so a harassment report can actually be judged.
    // Capped and read-only: this is the reporter asking staff to look at
    // this specific thread, not a general licence to browse anyone's DMs.
    conversationIds.length > 0
      ? db
          .selectFrom("message")
          .innerJoin("user", "user.id", "message.senderId")
          .select([
            "message.conversationId",
            "message.body",
            "message.createdAt",
            "user.name as senderName",
          ])
          .where("message.conversationId", "in", conversationIds)
          .orderBy("message.createdAt", "desc")
          .limit(CONVERSATION_REPORT_MESSAGE_CAP * conversationIds.length)
          .execute()
      : Promise.resolve([]),
  ]);
  const articleById = new Map(articles.map((a) => [a.id, a]));
  const commentById = new Map(comments.map((c) => [c.id, c]));
  const messagesByConversation = new Map<string, typeof conversationMessages>();
  for (const message of conversationMessages) {
    const bucket = messagesByConversation.get(message.conversationId) ?? [];
    if (bucket.length < CONVERSATION_REPORT_MESSAGE_CAP) {
      bucket.push(message);
      messagesByConversation.set(message.conversationId, bucket);
    }
  }

  const reports = rows.map((row) => {
    if (row.targetType === "article") {
      const article = articleById.get(row.targetId);
      return {
        ...row,
        createdAt: new Date(row.createdAt),
        targetHref: article ? publicArticleUrl(article.slug) : null,
        targetLabel: article ? article.title : "(article deleted)",
        targetExcerpt: article
          ? [article.title, article.excerpt].filter(Boolean).join(" — ").slice(0, 500)
          : "(article deleted)",
      };
    }
    if (row.targetType === "conversation") {
      // Oldest-first so it reads as a conversation, not a stack.
      const thread = [...(messagesByConversation.get(row.targetId) ?? [])].reverse();
      return {
        ...row,
        createdAt: new Date(row.createdAt),
        // No public URL exists for a private thread, by design.
        targetHref: null,
        targetLabel:
          thread.length > 0 ? "Reported conversation" : "(conversation deleted)",
        targetExcerpt:
          thread.length > 0
            ? thread
                .map((message) => `${message.senderName}: ${message.body}`)
                .join("\n")
                .slice(0, 2000)
            : "(conversation deleted)",
      };
    }
    const comment = commentById.get(row.targetId);
    return {
      ...row,
      createdAt: new Date(row.createdAt),
      targetHref: comment ? publicArticleUrl(comment.postSlug, { comments: true }) : null,
      targetLabel: comment ? `Comment: "${comment.body.slice(0, 80)}"` : "(comment deleted)",
      targetExcerpt: comment ? comment.body.slice(0, 500) : "(comment deleted)",
    };
  });

  return { reports, total };
}

// The tab badges — one grouped query.
export async function getReportCounts() {
  const rows = await db
    .selectFrom("report")
    .select(({ fn }) => ["status", fn.countAll<string>().as("count")])
    .groupBy("status")
    .execute();
  const byStatus = new Map(rows.map((row) => [row.status, Number(row.count)]));
  return {
    open: byStatus.get("open") ?? 0,
    resolved: byStatus.get("resolved") ?? 0,
    dismissed: byStatus.get("dismissed") ?? 0,
  };
}
