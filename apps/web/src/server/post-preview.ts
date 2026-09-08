import { sql, type ExpressionBuilder } from "kysely";
import type { PostPreview } from "@/lib/types";
import { colorForId, estimateReadMinutes, formatShortDate } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { primaryLabel } from "@/lib/taxonomy";
import { isLanguageId } from "@/lib/languages";
import { getTaxonomyLabelMap } from "@/server/taxonomy";
import { db } from "@/server/db/client";
import { memberOfWriterIds } from "@/server/membership-access";
import { CANDIDATE_POOL_SIZE, ensureFreshScores, FRESH_BASELINE } from "@/server/feed-ranking";
import {
  composeByLanguage,
  type VisitorLanguages,
} from "@/lib/visitor-language";
import type { Database } from "@/server/db/schema";

// The set of `post`/`user`/`profile` columns every PostPreview mapping below
// needs — kept in one place so the DB → PostPreview shape (used by the
// homepage feed, bookmarks, and profile pages) can't drift between call
// sites. Every query using this must `leftJoin` (not `innerJoin`) `profile`
// on `profile.userId = user.id` — a user's `profile` row is created by the
// signup hook (src/server/auth.ts) so it should always exist, but a left
// join means one missing row degrades to a dead-end profile link instead of
// silently dropping the post from the results.
export const postPreviewSelect = [
  "post.id",
  "post.slug",
  "post.title",
  "post.subtitle",
  "post.excerpt",
  "post.content",
  "post.categoryTags",
  "post.primaryCategory",
  "post.coverImageUrl",
  "post.viewCount",
  "post.likeCount",
  "post.visibility",
  "post.publishedAt",
  "user.id as authorId",
  "user.name as authorName",
  "user.image as authorImage",
  "profile.code as authorCode",
  "profile.verifiedCategory as authorBadgeSlug",
] as const;

export type PostPreviewRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  excerpt: string | null;
  content: unknown;
  categoryTags: string[];
  primaryCategory: string | null;
  coverImageUrl: string | null;
  viewCount: number;
  likeCount: number;
  visibility: "public" | "members";
  // Kysely types a scalar subquery as nullable since it can't statically
  // know `count(*)` without `GROUP BY` always returns exactly one row —
  // it does, so this is never actually null at runtime.
  commentCount: string | null;
  publishedAt: Date | null;
  authorId: string;
  authorName: string;
  authorImage: string | null;
  authorCode: string | null;
  authorBadgeSlug: string | null;
};

// A correlated scalar subquery rather than a join + GROUP BY — every query
// below already joins `user`/`profile` (and, for bookmarks, `bookmark`) 1:1
// against `post`, and a `comment` join would fan those rows out per
// comment, forcing every other selected column into a GROUP BY. Matches the
// same total (replies included) `getCommentsForPost`'s `totalCount` uses
// for the article page itself, so a card's count is never inconsistent
// with what you see after clicking into it. Postgres returns `count(*)` as
// a bigint, hence the `string` type here — cast with `Number(...)` in
// `toPostPreview`, same as the follower/following counts on `/id/[code]`.
export function commentCountExpr(eb: ExpressionBuilder<Database, "post">) {
  return eb
    .selectFrom("comment")
    .select((inner) => inner.fn.countAll<string>().as("count"))
    .whereRef("comment.postId", "=", "post.id")
    .as("commentCount");
}

// labelMap: the LIVE DB taxonomy labels (server/taxonomy.ts) — pass it so
// a founder-renamed category shows its new name on cards immediately; the
// code-level primaryLabel and the save-time categoryTags mirror are the
// fallbacks for slugs the DB no longer knows.
// memberWriterIds: the writers the CURRENT viewer may see member-only chips
// for (their own id included) — from memberOfWriterIds. Omitted where there
// is no viewer, which is exactly when no chip should appear.
export function toPostPreview(
  row: PostPreviewRow,
  labelMap?: Map<string, string>,
  memberWriterIds?: ReadonlySet<string>,
): PostPreview {
  return {
    // The real post id, not the slug — `ArticleCard` links to `/p/{id}`,
    // which resolves either one (see the [id] route), and bookmark removal
    // needs the real id to call DELETE /api/bookmarks/{postId}.
    id: row.id,
    slug: row.slug,
    thumbnailUrl: row.coverImageUrl,
    visibility: row.visibility,
    showMemberLabel:
      row.visibility === "members" && Boolean(memberWriterIds?.has(row.authorId)),
    topic:
      (row.primaryCategory ? labelMap?.get(row.primaryCategory) : undefined) ??
      primaryLabel(row.primaryCategory) ??
      row.categoryTags[0] ??
      "Article",
    title: row.title,
    excerpt: row.excerpt ?? row.subtitle ?? "",
    author: {
      id: row.authorId,
      username: row.authorId,
      name: row.authorName,
      initials: getInitials(row.authorName),
      color: colorForId(row.authorId),
      image: row.authorImage,
      badgeSlug: row.authorBadgeSlug,
      hasNew: false,
      // `/id/{code}` is the real-profile URL — there's no @handle/username
      // concept, `code` is just the auto-generated profile identifier.
      // Falls back to non-clickable if a profile row is somehow missing.
      profileHref: row.authorCode ? `/id/${row.authorCode}` : null,
    },
    readMinutes: estimateReadMinutes(row.content),
    // publishedAt is always set for anything this module queries (every
    // caller filters on `publishedAt is not null`) — the `!` just reflects
    // that where clause, not an assumption made here.
    publishedAt: new Date(row.publishedAt!).toISOString(),
    publishedShort: formatShortDate(row.publishedAt!),
    stats: { views: row.viewCount, likes: row.likeCount, comments: Number(row.commentCount ?? 0) },
  };
}

/**
 * How far down the score-ranked list the signed-out feed composes languages.
 *
 * Composition permutes items, so it has to run over a pool that does not move
 * between one "Load more" and the next — otherwise an article held back on
 * page one reappears on page two. A fixed pool sliced by offset gives every
 * article exactly once. Past the pool, paging continues in plain score order,
 * which is where those ranks were never composed in the first place. Same
 * horizon as the personalized feed's candidate pool, for the same reason.
 */
const GUEST_LANGUAGE_POOL = CANDIDATE_POOL_SIZE;

export async function getRecentPublishedPosts(
  limit = 24,
  // What this signed-out visitor should be shown, and in what mix
  // (lib/visitor-language.ts). Null = nothing is known about them, so the
  // feed does not narrow at all — never a silent guess.
  //
  // This is a composition rule, not a filter and not a score: an article in
  // another language is moved down the page, never removed. Guests are the
  // only readers that is true of; a signed-in reader's chosen languages stay
  // a hard filter.
  visitorLanguages?: VisitorLanguages | null,
  // Guest paging: the ranking is the same for everyone, so a plain offset
  // is stable enough between two clicks of "Load more".
  offset = 0,
): Promise<PostPreview[]> {
  // Reach-ranked (Reach Engine Phase B): engagement quality × freshness,
  // not newest-first. Scores refresh on demand when stale (feed-ranking.ts);
  // a brand-new post with no score row yet ranks at the freshness baseline
  // instead of being invisible until the next refresh.
  await ensureFreshScores();
  const compose = Boolean(visitorLanguages) && offset < GUEST_LANGUAGE_POOL;
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .leftJoin("postScore", "postScore.postId", "post.id")
    .select((eb) => [...postPreviewSelect, "post.language", commentCountExpr(eb)])
    .where("post.publishedAt", "is not", null)
    .orderBy(sql`coalesce("postScore"."score", ${sql.lit(FRESH_BASELINE)})`, "desc")
    .orderBy("post.publishedAt", "desc")
    .offset(compose ? 0 : offset)
    .limit(compose ? GUEST_LANGUAGE_POOL : limit)
    .execute();

  const page = compose
    ? composeByLanguage(rows, (row) => row.language, visitorLanguages!, {
        pageSize: limit,
      }).slice(offset, offset + limit)
    : rows;

  // No viewer here: this is the signed-out / unpersonalized feed, and a
  // reader with no session is a member of nobody. getHomeFeed is the
  // signed-in path and passes real memberships.
  const labelMap = await getTaxonomyLabelMap();
  return page.map((row) => toPostPreview(row, labelMap));
}

/**
 * The languages articles have actually been published in.
 *
 * Powers the signed-out language bar's choices, so it offers what exists
 * rather than the whole sixteen-language roster, most of which nobody has
 * written in yet. Small and cheap — the distinct set over one indexed column.
 */
export async function getPublishedLanguages(): Promise<string[]> {
  const rows = await db
    .selectFrom("post")
    .select("language")
    .distinct()
    .where("publishedAt", "is not", null)
    .where("language", "is not", null)
    .execute();
  return rows.map((row) => row.language!).filter(isLanguageId);
}

export async function getBookmarkedPosts(
  userId: string,
): Promise<Array<PostPreview & { bookmarkedAt: string }>> {
  // The bookmark owner IS the viewer here, so their memberships decide
  // which saved articles carry the member-only chip.
  const memberWriterIds = await memberOfWriterIds(userId);
  const rows = await db
    .selectFrom("bookmark")
    .innerJoin("post", "post.id", "bookmark.postId")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb), "bookmark.createdAt as bookmarkedAt"])
    .where("bookmark.userId", "=", userId)
    .where("post.publishedAt", "is not", null)
    .orderBy("bookmark.createdAt", "desc")
    .execute();

  return rows.map((row) => ({
    ...toPostPreview(row, undefined, memberWriterIds),
    bookmarkedAt: new Date(row.bookmarkedAt).toISOString(),
  }));
}

// "Related Articles" (homepage feed, profile pages, and the article page's
// suggestion rail all reuse the same `ArticleCard`/`FeedGrid` this feeds —
// see docs/design/DESIGN_AGENT_RULES.md).
//
// Related means SHARED SUBJECT, not newest. The article's own category and
// topics are read here rather than passed in by the caller: a related rail
// is "more like this one", so the taxonomy it scores against belongs to the
// post being read, and no call site has to know that. Recency is the
// fallback, not the rule — a candidate sharing nothing scores zero and
// still fills the rail when there is nothing closer, which is what keeps
// this useful on a young archive.
export async function getSuggestedPosts(
  excludePostId: string,
  limit = 4,
  // Related articles are a suggestion surface, so the reader's hard
  // language filter applies here exactly like the home feed.
  languages?: string[],
): Promise<PostPreview[]> {
  const source = await db
    .selectFrom("post")
    .select(["primaryCategory", "topicTags"])
    .where("id", "=", excludePostId)
    .executeTakeFirst();

  const sourceCategory = source?.primaryCategory ?? null;
  const sourceTopics = source?.topicTags ?? [];

  let query = db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("post.publishedAt", "is not", null)
    .where("post.id", "!=", excludePostId);
  if (languages && languages.length > 0) {
    query = query.where("post.language", "in", languages);
  }

  // A shared topic is the stronger signal — it is the specific subject,
  // where the category is the shelf it sits on — so each one is worth more
  // than the category match, and two shared topics outrank one.
  const categoryMatch = sourceCategory
    ? sql<number>`(case when "post"."primaryCategory" = ${sourceCategory} then 2 else 0 end)`
    : sql<number>`0`;
  const topicOverlap =
    sourceTopics.length > 0
      ? sql<number>`(select count(*) from unnest("post"."topicTags") as tag where tag = any(${sourceTopics}))`
      : sql<number>`0`;

  const rows = await query
    .orderBy(sql<number>`${categoryMatch} + 3 * ${topicOverlap}`, "desc")
    .orderBy("post.publishedAt", "desc")
    .limit(limit)
    .execute();

  const labelMap = await getTaxonomyLabelMap();
  return rows.map((row) => toPostPreview(row, labelMap));
}

// The Following feed: recent published posts by the writers this user
// follows, newest first — the real content behind /following, not just
// the avatar strip.
export async function getFollowedWritersPosts(
  viewerId: string,
  limit = 30,
): Promise<PostPreview[]> {
  const rows = await db
    .selectFrom("follow")
    .innerJoin("post", "post.authorId", "follow.followingId")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("follow.followerId", "=", viewerId)
    .where("post.publishedAt", "is not", null)
    .orderBy("post.publishedAt", "desc")
    .limit(limit)
    .execute();

  const labelMap = await getTaxonomyLabelMap();
  return rows.map((row) => toPostPreview(row, labelMap));
}

// A series' published episodes in the writer's saved reading order
// (0062's seriesPosition), falling back to publish order for a series
// nobody has reordered — which is how it read before 06.18 existed.
export async function getPublishedPostsInSeries(seriesId: string): Promise<PostPreview[]> {
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("post.seriesId", "=", seriesId)
    .where("post.publishedAt", "is not", null)
    .orderBy("post.seriesPosition", (ob) => ob.asc().nullsLast())
    .orderBy("post.publishedAt", "asc")
    .execute();

  const labelMap = await getTaxonomyLabelMap();
  return rows.map((row) => toPostPreview(row, labelMap));
}

// viewerId: whoever is LOOKING, not whose profile this is. Passing the
// author by mistake would show every visitor the member-only chips on that
// writer's page, which is the one thing the design says not to do.
export async function getPublishedPostsByAuthor(
  authorId: string,
  viewerId: string | null = null,
): Promise<PostPreview[]> {
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("post.authorId", "=", authorId)
    .where("post.publishedAt", "is not", null)
    .orderBy("post.publishedAt", "desc")
    .execute();

  const [labelMap, memberWriterIds] = await Promise.all([
    getTaxonomyLabelMap(),
    memberOfWriterIds(viewerId),
  ]);
  return rows.map((row) => toPostPreview(row, labelMap, memberWriterIds));
}
