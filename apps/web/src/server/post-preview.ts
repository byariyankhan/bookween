import type { PostPreview } from "@/lib/types";
import { colorForId, estimateReadMinutes, formatShortDate } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { db } from "@/server/db/client";

// The set of `post`/`user`/`profile` columns every PostPreview mapping below
// needs — kept in one place so the DB → PostPreview shape (used by the
// homepage feed, bookmarks, and profile pages) can't drift between call
// sites. Every query using this must `leftJoin` (not `innerJoin`) `profile`
// on `profile.userId = user.id` — a user's `profile` row is created by the
// signup hook (src/server/auth.ts) so it should always exist, but a left
// join means one missing row degrades to a dead-end profile link instead of
// silently dropping the post from the results.
const postPreviewSelect = [
  "post.id",
  "post.slug",
  "post.title",
  "post.subtitle",
  "post.excerpt",
  "post.content",
  "post.categoryTags",
  "post.coverImageUrl",
  "post.viewCount",
  "post.likeCount",
  "post.publishedAt",
  "user.id as authorId",
  "user.name as authorName",
  "user.image as authorImage",
  "profile.code as authorCode",
] as const;

type PostPreviewRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  excerpt: string | null;
  content: unknown;
  categoryTags: string[];
  coverImageUrl: string | null;
  viewCount: number;
  likeCount: number;
  publishedAt: Date | null;
  authorId: string;
  authorName: string;
  authorImage: string | null;
  authorCode: string | null;
};

function toPostPreview(row: PostPreviewRow): PostPreview {
  return {
    // The real post id, not the slug — `ArticleCard` links to `/p/{id}`,
    // which resolves either one (see the [id] route), and bookmark removal
    // needs the real id to call DELETE /api/bookmarks/{postId}.
    id: row.id,
    thumbnailUrl: row.coverImageUrl,
    topic: row.categoryTags[0] ?? "Article",
    title: row.title,
    excerpt: row.excerpt ?? row.subtitle ?? "",
    author: {
      id: row.authorId,
      username: row.authorId,
      name: row.authorName,
      initials: getInitials(row.authorName),
      color: colorForId(row.authorId),
      image: row.authorImage,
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
    publishedAt: formatShortDate(row.publishedAt!),
    stats: { views: row.viewCount, likes: row.likeCount, comments: 0 },
  };
}

export async function getRecentPublishedPosts(limit = 24): Promise<PostPreview[]> {
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select(postPreviewSelect)
    .where("post.publishedAt", "is not", null)
    .orderBy("post.publishedAt", "desc")
    .limit(limit)
    .execute();

  return rows.map(toPostPreview);
}

export async function getBookmarkedPosts(
  userId: string,
): Promise<Array<PostPreview & { bookmarkedAt: string }>> {
  const rows = await db
    .selectFrom("bookmark")
    .innerJoin("post", "post.id", "bookmark.postId")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select([...postPreviewSelect, "bookmark.createdAt as bookmarkedAt"])
    .where("bookmark.userId", "=", userId)
    .where("post.publishedAt", "is not", null)
    .orderBy("bookmark.createdAt", "desc")
    .execute();

  return rows.map((row) => ({
    ...toPostPreview(row),
    bookmarkedAt: new Date(row.bookmarkedAt).toISOString(),
  }));
}

// "Related Articles" (homepage feed, profile pages, and the article page's
// suggestion rail all reuse the same `ArticleCard`/`FeedGrid` this feeds —
// see docs/design/DESIGN_AGENT_RULES.md) — there's no tagging/similarity
// engine yet, so "related" is just the most recent other published posts.
export async function getSuggestedPosts(
  excludePostId: string,
  limit = 4,
): Promise<PostPreview[]> {
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select(postPreviewSelect)
    .where("post.publishedAt", "is not", null)
    .where("post.id", "!=", excludePostId)
    .orderBy("post.publishedAt", "desc")
    .limit(limit)
    .execute();

  return rows.map(toPostPreview);
}

export async function getPublishedPostsByAuthor(authorId: string): Promise<PostPreview[]> {
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select(postPreviewSelect)
    .where("post.authorId", "=", authorId)
    .where("post.publishedAt", "is not", null)
    .orderBy("post.publishedAt", "desc")
    .execute();

  return rows.map(toPostPreview);
}
