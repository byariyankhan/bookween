import { sql } from "kysely";
import type { SearchTagResult, SearchWriterResult } from "@/lib/fixtures/search-results";
import type { PostPreview } from "@/lib/types";
import { colorForId } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { db } from "@/server/db/client";
import { memberOfWriterIds } from "@/server/membership-access";
import { commentCountExpr, postPreviewSelect, toPostPreview } from "@/server/post-preview";
import { getTaxonomyLabelMap } from "@/server/taxonomy";

const RESULT_LIMIT = 20;

// Search results are the same card as the feed (founder, 2026-08-27), so
// they are the same shape as the feed: PostPreview, built by the same
// mapper. The list row this replaced had no cover image at all — it drew a
// placeholder icon over a flat tone — so a search result used to look
// nothing like the same post anywhere else on the site.
export async function searchArticles(
  query: string,
  currentUserId: string | null,
): Promise<PostPreview[]> {
  const trimmed = query.trim();
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("post.publishedAt", "is not", null)
    .$if(trimmed !== "", (qb) =>
      qb.where((eb) =>
        eb.or([
          eb("post.title", "ilike", `%${trimmed}%`),
          eb("post.excerpt", "ilike", `%${trimmed}%`),
          eb("user.name", "ilike", `%${trimmed}%`),
        ]),
      ),
    )
    .orderBy("post.publishedAt", "desc")
    .limit(RESULT_LIMIT)
    .execute();

  if (rows.length === 0) return [];

  const [labelMap, memberWriterIds] = await Promise.all([
    getTaxonomyLabelMap(),
    memberOfWriterIds(currentUserId),
  ]);

  return rows.map((row) => toPostPreview(row, labelMap, memberWriterIds));
}

export async function searchWriters(
  query: string,
  currentUserId: string | null,
): Promise<SearchWriterResult[]> {
  const trimmed = query.trim();
  const rows = await db
    .selectFrom("user")
    .leftJoin("profile", "profile.userId", "user.id")
    .select(["user.id", "user.name", "user.image", "profile.bio", "profile.code", "profile.verifiedCategory as badgeSlug"])
    .$if(trimmed !== "", (qb) => qb.where("user.name", "ilike", `%${trimmed}%`))
    .orderBy("user.createdAt", "desc")
    .limit(RESULT_LIMIT)
    .execute();

  if (rows.length === 0) return [];

  const userIds = rows.map((row) => row.id);

  const followerCounts = await db
    .selectFrom("follow")
    .select(["followingId", (eb) => eb.fn.countAll<string>().as("count")])
    .where("followingId", "in", userIds)
    .groupBy("followingId")
    .execute();
  const followerCountById = new Map(followerCounts.map((row) => [row.followingId, Number(row.count)]));

  const articleCounts = await db
    .selectFrom("post")
    .select(["authorId", (eb) => eb.fn.countAll<string>().as("count")])
    .where("authorId", "in", userIds)
    .where("publishedAt", "is not", null)
    .groupBy("authorId")
    .execute();
  const articleCountById = new Map(articleCounts.map((row) => [row.authorId, Number(row.count)]));

  const followingIds = currentUserId
    ? new Set(
        (
          await db
            .selectFrom("follow")
            .select("followingId")
            .where("followerId", "=", currentUserId)
            .where("followingId", "in", userIds)
            .execute()
        ).map((row) => row.followingId),
      )
    : new Set<string>();

  return rows.map((row) => ({
    id: row.id,
    username: row.code ?? "",
    name: row.name,
    bio: row.bio ?? "",
    badgeSlug: row.badgeSlug,
    initials: getInitials(row.name),
    color: colorForId(row.id),
    image: row.image,
    followers: followerCountById.get(row.id) ?? 0,
    articles: articleCountById.get(row.id) ?? 0,
    isFollowing: followingIds.has(row.id),
  }));
}

export async function searchTags(query: string): Promise<SearchTagResult[]> {
  const trimmed = query.trim().replace(/^#/, "");
  const rows = await sql<{ tag: string; article_count: string }>`
    select tag, count(*) as article_count
    from (
      select unnest("categoryTags") as tag from post where "publishedAt" is not null
      union all
      select unnest(keywords) as tag from post where "publishedAt" is not null
    ) tags
    ${trimmed ? sql`where tag ilike ${`%${trimmed}%`}` : sql``}
    group by tag
    order by article_count desc
    limit ${RESULT_LIMIT}
  `.execute(db);

  return rows.rows.map((row) => ({
    name: row.tag,
    displayName: row.tag,
    articleCount: Number(row.article_count),
    // No tag-follow feature exists — an honest 0, not a fabricated number.
    followerCount: 0,
  }));
}

export async function getRelatedTags(limit = 8): Promise<string[]> {
  const result = await sql<{ tag: string }>`
    select tag, count(*) as article_count
    from (
      select unnest("categoryTags") as tag from post where "publishedAt" is not null
      union all
      select unnest(keywords) as tag from post where "publishedAt" is not null
    ) tags
    group by tag
    order by article_count desc
    limit ${limit}
  `.execute(db);

  return result.rows.map((row) => row.tag);
}

export async function getSuggestedWriters(
  currentUserId: string | null,
  limit = 3,
): Promise<SearchWriterResult[]> {
  let rows = await db
    .selectFrom("user")
    .leftJoin("profile", "profile.userId", "user.id")
    .select(["user.id", "user.name", "user.image", "profile.bio", "profile.code", "profile.verifiedCategory as badgeSlug"])
    // Strict role rule: only writers can be followed, so only writers
    // belong in a Writers to Follow rail.
    .where("profile.verifiedCategory", "is not", null)
    .$if(currentUserId !== null, (qb) => qb.where("user.id", "!=", currentUserId!))
    .orderBy("user.createdAt", "desc")
    .limit(limit + 10)
    .execute();

  if (currentUserId) {
    const alreadyFollowing = new Set(
      (
        await db
          .selectFrom("follow")
          .select("followingId")
          .where("followerId", "=", currentUserId)
          .execute()
      ).map((row) => row.followingId),
    );
    rows = rows.filter((row) => !alreadyFollowing.has(row.id));
  }

  rows = rows.slice(0, limit);
  if (rows.length === 0) return [];

  const userIds = rows.map((row) => row.id);
  const followerCounts = await db
    .selectFrom("follow")
    .select(["followingId", (eb) => eb.fn.countAll<string>().as("count")])
    .where("followingId", "in", userIds)
    .groupBy("followingId")
    .execute();
  const followerCountById = new Map(followerCounts.map((row) => [row.followingId, Number(row.count)]));

  const articleCounts = await db
    .selectFrom("post")
    .select(["authorId", (eb) => eb.fn.countAll<string>().as("count")])
    .where("authorId", "in", userIds)
    .where("publishedAt", "is not", null)
    .groupBy("authorId")
    .execute();
  const articleCountById = new Map(articleCounts.map((row) => [row.authorId, Number(row.count)]));

  return rows.map((row) => ({
    id: row.id,
    username: row.code ?? "",
    name: row.name,
    bio: row.bio ?? "",
    badgeSlug: row.badgeSlug,
    initials: getInitials(row.name),
    color: colorForId(row.id),
    image: row.image,
    followers: followerCountById.get(row.id) ?? 0,
    articles: articleCountById.get(row.id) ?? 0,
    isFollowing: false,
  }));
}
