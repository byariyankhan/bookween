import { sql } from "kysely";
import { db } from "@/server/db/client";
import { commentCountExpr, postPreviewSelect, toPostPreview } from "@/server/post-preview";
import { getTaxonomyLabelMap, type TaxonomyTopic } from "@/server/taxonomy";
import type { PostPreview } from "@/lib/types";

// The taxonomy as PAGES, not as a filter inside the app.
//
// Until now the ten categories and sixty-five topics existed only as a
// picker in the editor and a matching rule in the feed — a search engine
// could not see them at all. An article ranks for a specific question; a
// subject ranks for the subject, and is the door a reader arrives at before
// they know which article they want. These are those doors.
//
// Only ACTIVE rows get a page. A category the founder deactivates stops
// being a browsable destination immediately — 0066's own semantics are that
// a deactivated row leaves the pickers while its slug still resolves a label
// for content that already carries it, and a live hub page for a subject the
// site no longer files anything under would be exactly the thin page a
// search engine should not be asked to index.

// A hub is an archive, not a feed page. Deliberately generous: these pages
// exist so older writing stays reachable by something other than a sitemap.
export const TAXONOMY_PAGE_LIMIT = 48;

export type CategoryPage = {
  slug: string;
  label: string;
  topics: TaxonomyTopic[];
};

export type TopicPage = {
  slug: string;
  label: string;
  primarySlug: string;
  primaryLabel: string | null;
};

export async function getCategoryPage(slug: string): Promise<CategoryPage | null> {
  const category = await db
    .selectFrom("contentCategory")
    .select(["slug", "label"])
    .where("slug", "=", slug)
    .where("isActive", "=", true)
    .executeTakeFirst();
  if (!category) return null;

  const topics = await db
    .selectFrom("contentTopic")
    .select(["slug", "label", "primary"])
    .where("primary", "=", slug)
    .where("isActive", "=", true)
    .orderBy("label", "asc")
    .execute();

  return { slug: category.slug, label: category.label, topics };
}

export async function getTopicPage(slug: string): Promise<TopicPage | null> {
  const topic = await db
    .selectFrom("contentTopic")
    .leftJoin("contentCategory", "contentCategory.slug", "contentTopic.primary")
    .select([
      "contentTopic.slug as slug",
      "contentTopic.label as label",
      "contentTopic.primary as primarySlug",
      "contentCategory.label as primaryLabel",
    ])
    .where("contentTopic.slug", "=", slug)
    .where("contentTopic.isActive", "=", true)
    .executeTakeFirst();
  if (!topic) return null;

  return {
    slug: topic.slug,
    label: topic.label,
    primarySlug: topic.primarySlug,
    // Null only if the parent category was deactivated under it — the page
    // still works, it just has no parent link to offer.
    primaryLabel: topic.primaryLabel,
  };
}

export async function getPublishedPostsInCategory(
  slug: string,
  limit = TAXONOMY_PAGE_LIMIT,
): Promise<PostPreview[]> {
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("post.publishedAt", "is not", null)
    .where("post.primaryCategory", "=", slug)
    .orderBy("post.publishedAt", "desc")
    .limit(limit)
    .execute();

  const labelMap = await getTaxonomyLabelMap();
  return rows.map((row) => toPostPreview(row, labelMap));
}

export async function getPublishedPostsForTopic(
  slug: string,
  limit = TAXONOMY_PAGE_LIMIT,
): Promise<PostPreview[]> {
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("post.publishedAt", "is not", null)
    .where(sql<boolean>`${slug} = any("post"."topicTags")`)
    .orderBy("post.publishedAt", "desc")
    .limit(limit)
    .execute();

  const labelMap = await getTaxonomyLabelMap();
  return rows.map((row) => toPostPreview(row, labelMap));
}

// Every published article's language, for a hub page's own `lang` decision.
// A hub is genuinely mixed the moment two languages file under one subject,
// so it stays on the site's own language rather than claiming one.
export type TaxonomyHubCount = { slug: string; count: number; lastPublishedAt: Date | null };

// Which hubs actually have something on them. Used by the sitemap: an empty
// subject page is a real page but a thin one, the same rule profileEntries
// already applies to an empty reader profile.
export async function categoryHubCounts(): Promise<TaxonomyHubCount[]> {
  const rows = await db
    .selectFrom("contentCategory")
    .innerJoin("post", (join) =>
      join
        .onRef("post.primaryCategory", "=", "contentCategory.slug")
        .on("post.publishedAt", "is not", null),
    )
    .select([
      "contentCategory.slug as slug",
      sql<number>`count("post"."id")`.as("count"),
      sql<Date | null>`max("post"."publishedAt")`.as("lastPublishedAt"),
    ])
    .where("contentCategory.isActive", "=", true)
    .groupBy("contentCategory.slug")
    .execute();

  return rows.map((row) => ({ ...row, count: Number(row.count) }));
}

export async function topicHubCounts(): Promise<TaxonomyHubCount[]> {
  const rows = await db
    .selectFrom("contentTopic")
    .innerJoin("post", (join) =>
      join
        .on(sql<boolean>`"contentTopic"."slug" = any("post"."topicTags")`)
        .on("post.publishedAt", "is not", null),
    )
    .select([
      "contentTopic.slug as slug",
      sql<number>`count("post"."id")`.as("count"),
      sql<Date | null>`max("post"."publishedAt")`.as("lastPublishedAt"),
    ])
    .where("contentTopic.isActive", "=", true)
    .groupBy("contentTopic.slug")
    .execute();

  return rows.map((row) => ({ ...row, count: Number(row.count) }));
}

// The label for a category that really has a live hub page. Deliberately
// isActive-gated: this is what the article page's breadcrumb rung is built
// from, and a rung pointing at a deactivated category would 404 — Google
// drops the whole breadcrumb when one step does not resolve.
export async function activeCategoryLabel(slug: string | null): Promise<string | null> {
  if (!slug) return null;
  const row = await db
    .selectFrom("contentCategory")
    .select("label")
    .where("slug", "=", slug)
    .where("isActive", "=", true)
    .executeTakeFirst();
  return row?.label ?? null;
}
