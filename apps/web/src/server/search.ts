import type { SearchWriterResult } from "@/lib/search";
import type { PostPreview } from "@/lib/types";
import { colorForId } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { db } from "@/server/db/client";
import { memberOfWriterIds } from "@/server/membership-access";
import { commentCountExpr, postPreviewSelect, toPostPreview } from "@/server/post-preview";
import { getTaxonomyLabelMap } from "@/server/taxonomy";

const RESULT_LIMIT = 20;

// A writer row's two live numbers, batched for the page of results — the
// Writers tab and the Writers-to-Follow rail both need them, and both used
// to run these two grouped queries as separate copies.
async function writerCounts(userIds: string[]) {
  const [followerCounts, articleCounts] = await Promise.all([
    db
      .selectFrom("follow")
      .select(["followingId", (eb) => eb.fn.countAll<string>().as("count")])
      .where("followingId", "in", userIds)
      .groupBy("followingId")
      .execute(),
    db
      .selectFrom("post")
      .select(["authorId", (eb) => eb.fn.countAll<string>().as("count")])
      .where("authorId", "in", userIds)
      .where("publishedAt", "is not", null)
      .groupBy("authorId")
      .execute(),
  ]);
  return {
    followerCountById: new Map(followerCounts.map((row) => [row.followingId, Number(row.count)])),
    articleCountById: new Map(articleCounts.map((row) => [row.authorId, Number(row.count)])),
  };
}

type WriterRow = {
  id: string;
  name: string;
  image: string | null;
  bio: string | null;
  code: string | null;
  badgeSlug: string | null;
};

function toWriterResult(
  row: WriterRow,
  followerCountById: Map<string, number>,
  articleCountById: Map<string, number>,
  isFollowing: boolean,
): SearchWriterResult {
  return {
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
    isFollowing,
  };
}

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
  // A blank query returns nothing rather than the whole table. It used to
  // mean "no filter", which made simply opening /search dump every
  // published article — see the note in api/search/route.ts. Guarding it
  // here as well as at the route means no future caller can bring that
  // back by accident.
  if (trimmed === "") return [];
  const rows = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [...postPreviewSelect, commentCountExpr(eb)])
    .where("post.publishedAt", "is not", null)
    .where((eb) =>
      eb.or([
        eb("post.title", "ilike", `%${trimmed}%`),
        eb("post.excerpt", "ilike", `%${trimmed}%`),
        eb("user.name", "ilike", `%${trimmed}%`),
      ]),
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
  if (trimmed === "") return [];
  const rows = await db
    .selectFrom("user")
    .leftJoin("profile", "profile.userId", "user.id")
    .select(["user.id", "user.name", "user.image", "profile.bio", "profile.code", "profile.verifiedCategory as badgeSlug"])
    .where("user.name", "ilike", `%${trimmed}%`)
    .orderBy("user.createdAt", "desc")
    .limit(RESULT_LIMIT)
    .execute();

  if (rows.length === 0) return [];

  const userIds = rows.map((row) => row.id);

  const { followerCountById, articleCountById } = await writerCounts(userIds);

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

  return rows.map((row) =>
    toWriterResult(row, followerCountById, articleCountById, followingIds.has(row.id)),
  );
}



