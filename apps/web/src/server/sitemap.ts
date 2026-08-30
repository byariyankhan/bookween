import { sql } from "kysely";
import { db } from "@/server/db/client";
import { categoryHubCounts, topicHubCounts } from "@/server/taxonomy-pages";

export type SitemapEntry = {
  path: string;
  lastModified: Date | null;
};

// Everything the public site actually serves as content, and nothing else.
//
// What is deliberately left out: /search (a query surface, not a page),
// /login, /signup and every settings/messages/bookmarks route (private or
// pointless to index), and /admin (which 404s on this host anyway — listing
// it would only advertise the path). Members-only articles ARE included:
// verified search crawlers are served the full text with the paywall
// declared in the page's own JSON-LD, which is the sanctioned arrangement.

export async function publishedArticleEntries(): Promise<SitemapEntry[]> {
  const rows = await db
    .selectFrom("post")
    .select(["slug", "updatedAt", "publishedAt"])
    .where("publishedAt", "is not", null)
    .where("slug", "is not", null)
    .orderBy("publishedAt", "desc")
    .execute();

  return rows
    .filter((row): row is typeof row & { slug: string } => Boolean(row.slug))
    .map((row) => ({
      path: `/article/${encodeURIComponent(row.slug)}`,
      lastModified: row.updatedAt ?? row.publishedAt ?? null,
    }));
}

// A profile earns a place once it has something on it: a verified writer
// badge, or at least one published article. An empty reader profile is a
// real page but a thin one, and asking a search engine to index a few
// hundred of those helps nobody.
export async function profileEntries(): Promise<SitemapEntry[]> {
  const rows = await db
    .selectFrom("profile")
    .leftJoin("post", (join) =>
      join.onRef("post.authorId", "=", "profile.userId").on("post.publishedAt", "is not", null),
    )
    .select([
      "profile.code as code",
      sql<Date | null>`max("post"."updatedAt")`.as("lastPostAt"),
      sql<number>`count("post"."id")`.as("postCount"),
      "profile.verifiedCategory as verifiedCategory",
    ])
    .groupBy(["profile.code", "profile.verifiedCategory"])
    .execute();

  return rows
    .filter((row) => row.verifiedCategory !== null || Number(row.postCount) > 0)
    .map((row) => ({ path: `/id/${encodeURIComponent(row.code)}`, lastModified: row.lastPostAt }));
}

// A series page lists its published episodes, so an empty one has nothing
// to show and nothing to index. A private series (0062) is the writer's
// own shelf and 404s for everyone else, so it never belongs here either.
export async function seriesEntries(): Promise<SitemapEntry[]> {
  const rows = await db
    .selectFrom("series")
    .innerJoin("post", (join) =>
      join.onRef("post.seriesId", "=", "series.id").on("post.publishedAt", "is not", null),
    )
    .select(["series.id as id", sql<Date | null>`max("post"."updatedAt")`.as("lastPostAt")])
    .where("series.visibility", "=", "public")
    .groupBy("series.id")
    .execute();

  return rows.map((row) => ({ path: `/series/${row.id}`, lastModified: row.lastPostAt }));
}

// The subject hubs — a category or topic page — and only the ones that have
// something on them. Same thin-page rule profileEntries applies to an empty
// reader profile: an active category nobody has filed an article under is a
// real page with nothing to index.
export async function taxonomyEntries(): Promise<SitemapEntry[]> {
  const [categories, topics] = await Promise.all([categoryHubCounts(), topicHubCounts()]);

  return [
    ...categories.map((row) => ({
      path: `/category/${encodeURIComponent(row.slug)}`,
      lastModified: row.lastPublishedAt,
    })),
    ...topics.map((row) => ({
      path: `/topic/${encodeURIComponent(row.slug)}`,
      lastModified: row.lastPublishedAt,
    })),
  ];
}
