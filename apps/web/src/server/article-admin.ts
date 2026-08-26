import { sql, type SqlBool, type ExpressionBuilder } from "kysely";
import { db } from "@/server/db/client";
import type { Database } from "@/server/db/schema";

// Backing queries for the dashboard's Articles screen — the last nav item
// from the Figma dashboard design that never got a screen. Same shape as
// user-admin.ts: one filter expression shared by the count and the rows so
// the two can never drift, page-size constant exported for the page's
// range/pagination math.

export type AdminArticleStatus = "all" | "published" | "members" | "drafts";

export type AdminArticleRow = {
  id: string;
  title: string;
  slug: string | null;
  coverImageUrl: string | null;
  visibility: string;
  language: string | null;
  categoryTags: string[];
  publishedAt: Date | null;
  updatedAt: Date;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  authorId: string;
  authorName: string;
  authorEmail: string;
  authorImage: string | null;
  authorCode: string | null;
};

export type AdminArticleStats = {
  published: number;
  drafts: number;
  members: number;
  publishedLast30Days: number;
};

export const ADMIN_ARTICLES_PAGE_SIZE = 15;

function statusFilter(eb: ExpressionBuilder<Database, "post">, status: AdminArticleStatus) {
  switch (status) {
    case "published":
      return eb("post.publishedAt", "is not", null);
    case "members":
      return eb.and([eb("post.publishedAt", "is not", null), eb("post.visibility", "=", "members")]);
    case "drafts":
      return eb("post.publishedAt", "is", null);
    default:
      return eb.val<SqlBool>(true);
  }
}

export async function listAdminArticles(filters: {
  query?: string;
  status: AdminArticleStatus;
  page: number;
}): Promise<{ articles: AdminArticleRow[]; total: number; pageCount: number }> {
  const { query, status } = filters;
  const page = Math.max(1, filters.page);

  const base = db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .where((eb) => statusFilter(eb, status))
    .$if(Boolean(query), (qb) =>
      qb.where((eb) =>
        eb.or([
          eb("post.title", "ilike", `%${query}%`),
          eb("user.name", "ilike", `%${query}%`),
          eb("user.email", "ilike", `%${query}%`),
        ]),
      ),
    );

  const [rows, countRow] = await Promise.all([
    base
      .select((eb) => [
        "post.id",
        "post.title",
        "post.slug",
        "post.coverImageUrl",
        "post.visibility",
        "post.language",
        "post.categoryTags",
        "post.publishedAt",
        "post.updatedAt",
        "post.viewCount",
        "post.likeCount",
        eb
          .selectFrom("comment")
          .select(({ fn }) => fn.countAll<string>().as("count"))
          .whereRef("comment.postId", "=", "post.id")
          .as("commentCount"),
        "post.authorId",
        "user.name as authorName",
        "user.email as authorEmail",
        "user.image as authorImage",
        "profile.code as authorCode",
      ])
      // Published lists read as a history (newest first); a draft has no
      // publish date, so drafts (and the All tab's draft rows) fall back to
      // their last edit.
      .orderBy(sql`coalesce("post"."publishedAt", "post"."updatedAt")`, "desc")
      .limit(ADMIN_ARTICLES_PAGE_SIZE)
      .offset((page - 1) * ADMIN_ARTICLES_PAGE_SIZE)
      .execute(),
    base.select(({ fn }) => fn.countAll<string>().as("count")).executeTakeFirst(),
  ]);

  const total = Number(countRow?.count ?? 0);
  return {
    articles: rows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      coverImageUrl: row.coverImageUrl,
      visibility: row.visibility,
      language: row.language,
      categoryTags: row.categoryTags ?? [],
      publishedAt: row.publishedAt ? new Date(row.publishedAt) : null,
      updatedAt: new Date(row.updatedAt),
      viewCount: row.viewCount,
      likeCount: row.likeCount,
      commentCount: Number(row.commentCount ?? 0),
      authorId: row.authorId,
      authorName: row.authorName,
      authorEmail: row.authorEmail,
      authorImage: row.authorImage,
      authorCode: row.authorCode,
    })),
    total,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_ARTICLES_PAGE_SIZE)),
  };
}

// One grouped pass over post — every stat-card number is a real count.
export async function getArticleStats(): Promise<AdminArticleStats> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const row = await db
    .selectFrom("post")
    .select(({ fn }) => [
      fn
        .count<string>(sql`case when "publishedAt" is not null then 1 end`)
        .as("published"),
      fn.count<string>(sql`case when "publishedAt" is null then 1 end`).as("drafts"),
      fn
        .count<string>(sql`case when "publishedAt" is not null and visibility = 'members' then 1 end`)
        .as("members"),
      fn
        .count<string>(sql`case when "publishedAt" > ${since} then 1 end`)
        .as("publishedLast30Days"),
    ])
    .executeTakeFirst();

  return {
    published: Number(row?.published ?? 0),
    drafts: Number(row?.drafts ?? 0),
    members: Number(row?.members ?? 0),
    publishedLast30Days: Number(row?.publishedLast30Days ?? 0),
  };
}
