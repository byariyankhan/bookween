import { db } from "@/server/db/client";

export type FeedItem = {
  slug: string;
  title: string;
  excerpt: string | null;
  authorName: string | null;
  language: string | null;
  publishedAt: Date;
  updatedAt: Date | null;
};

// The 50 most recent published articles. A feed is a "what is new" surface,
// not an archive — the sitemap already carries everything, and a feed that
// grows without bound only gets slower and less useful.
export const FEED_LIMIT = 50;

export async function recentPublishedArticles(): Promise<FeedItem[]> {
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .select([
      "post.slug as slug",
      "post.title as title",
      "post.excerpt as excerpt",
      "post.publishedAt as publishedAt",
      "post.language as language",
      "post.updatedAt as updatedAt",
      "user.name as authorName",
    ])
    .where("post.publishedAt", "is not", null)
    .where("post.slug", "is not", null)
    .orderBy("post.publishedAt", "desc")
    .limit(FEED_LIMIT)
    .execute();

  return rows
    .filter((row): row is typeof row & { slug: string; publishedAt: Date } =>
      Boolean(row.slug && row.publishedAt),
    )
    .map((row) => ({
      slug: row.slug,
      title: row.title,
      excerpt: row.excerpt,
      authorName: row.authorName,
      language: row.language,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
    }));
}
