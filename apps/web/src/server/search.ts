import { sql } from "kysely";
import type {
  SearchArticleResult,
  SearchTagResult,
  SearchWriterResult,
} from "@/lib/fixtures/search-results";
import { estimateReadMinutes, formatShortDate, colorForId } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { db } from "@/server/db/client";

const RESULT_LIMIT = 20;
// No cover-image support in Codex's list-style ArticleResultRow (it always
// shows a placeholder icon over a flat color, unlike the card-style
// ArticleCard elsewhere) — matching that existing visual rather than adding
// image rendering to it.
const DEFAULT_THUMBNAIL_TONE = "#202530";

export async function searchArticles(query: string): Promise<SearchArticleResult[]> {
  const trimmed = query.trim();
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select([
      "post.id",
      "post.title",
      "post.excerpt",
      "post.subtitle",
      "post.content",
      "post.viewCount",
      "post.likeCount",
      "post.publishedAt",
      "user.id as authorId",
      "user.name as authorName",
      "user.image as authorImage",
      "profile.code as authorCode",
      "profile.verifiedCategory as authorBadgeSlug",
    ])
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

  const commentCounts = await db
    .selectFrom("comment")
    .select(["postId", (eb) => eb.fn.countAll<string>().as("count")])
    .where(
      "postId",
      "in",
      rows.map((row) => row.id),
    )
    .groupBy("postId")
    .execute();
  const commentCountById = new Map(commentCounts.map((row) => [row.postId, Number(row.count)]));

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.excerpt ?? row.subtitle ?? "",
    readMinutes: estimateReadMinutes(row.content),
    // publishedAt can't be null (filtered above); the column type still is.
    publishedAt: formatShortDate(row.publishedAt!),
    thumbnailTone: DEFAULT_THUMBNAIL_TONE,
    author: {
      badgeSlug: row.authorBadgeSlug,
      id: row.authorId,
      // `/id/{code}` real profile route (see the profile-code and
      // homepage-feed entries in AI_HANDOFF.md) — reusing the `username`
      // slot on this pre-existing search type rather than adding a new field.
      username: row.authorCode ?? "",
      name: row.authorName,
      initials: getInitials(row.authorName),
      color: colorForId(row.authorId),
      image: row.authorImage,
    },
    stats: {
      views: row.viewCount,
      likes: row.likeCount,
      comments: commentCountById.get(row.id) ?? 0,
    },
  }));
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
