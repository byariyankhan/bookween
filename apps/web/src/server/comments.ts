import { sql } from "kysely";
import { COMMENTS_FIRST_PAGE, COMMENTS_PAGE_SIZE, type CommentItem } from "@/lib/comments";
import { colorForId } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { db } from "@/server/db/client";

function toRelativeTimestamp(date: Date): string {
  const seconds = Math.max(0, (Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// Sort orders for a thread. Replies inside a thread are always oldest-first
// (a conversation reads downward); only the top-level order changes.
export type CommentSort = "recent" | "liked" | "oldest";
export const COMMENT_SORTS: readonly CommentSort[] = ["recent", "liked", "oldest"];
export function isCommentSort(value: unknown): value is CommentSort {
  return typeof value === "string" && (COMMENT_SORTS as readonly string[]).includes(value);
}

// Page sizes live in lib/comments.ts (the client sends them). The first
// page is three — the founder's number: a reader who came for the article
// should not scroll past a wall of comments to reach Related Articles.
export { COMMENTS_FIRST_PAGE, COMMENTS_PAGE_SIZE };

export type CommentPage = {
  comments: CommentItem[];
  // Every comment on the post, replies included — the number the article
  // page and the engagement bar print.
  totalCount: number;
  // Top-level threads on the post, so the client knows whether a next page
  // exists without a second request.
  threadCount: number;
};

// One PAGE of a post's comment thread, not the whole thread. The page is
// `limit` top-level comments in `sort` order starting at `offset`, each
// with ALL of its replies (a thread is read whole; paging inside one would
// cut a conversation in half). Until this existed the article page pulled
// every comment on the post on every load and the "Load more" button only
// revealed what was already downloaded.
export async function getCommentsForPost(
  postId: string,
  currentUserId: string | null,
  {
    sort = "recent",
    offset = 0,
    limit = COMMENTS_FIRST_PAGE,
  }: { sort?: CommentSort; offset?: number; limit?: number } = {},
): Promise<CommentPage> {
  const [totals] = await db
    .selectFrom("comment")
    .select((eb) => [
      eb.fn.countAll<string>().as("total"),
      eb.fn
        .count<string>(sql`case when "comment"."parentId" is null then 1 end`)
        .as("threads"),
    ])
    .where("comment.postId", "=", postId)
    .execute();
  const totalCount = Number(totals?.total ?? 0);
  const threadCount = Number(totals?.threads ?? 0);
  if (threadCount === 0) {
    return { comments: [], totalCount, threadCount };
  }

  let topQuery = db
    .selectFrom("comment")
    .select("comment.id")
    .where("comment.postId", "=", postId)
    .where("comment.parentId", "is", null);
  if (sort === "liked") {
    topQuery = topQuery
      .orderBy(
        sql`(select count(*) from "commentLike" cl where cl."commentId" = "comment"."id")`,
        "desc",
      )
      .orderBy("comment.createdAt", "desc");
  } else if (sort === "oldest") {
    topQuery = topQuery.orderBy("comment.createdAt", "asc");
  } else {
    topQuery = topQuery.orderBy("comment.createdAt", "desc");
  }
  const topIds = (await topQuery.offset(offset).limit(limit).execute()).map((row) => row.id);
  if (topIds.length === 0) {
    return { comments: [], totalCount, threadCount };
  }

  const rows = await db
    .selectFrom("comment")
    .innerJoin("user", "user.id", "comment.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select([
      "comment.id",
      "comment.parentId",
      "comment.body",
      "comment.createdAt",
      "comment.authorId",
      "user.name as authorName",
      "user.image as authorImage",
      "profile.code as authorCode",
      "profile.verifiedCategory as authorBadgeSlug",
    ])
    .where("comment.postId", "=", postId)
    .where((eb) => eb.or([eb("comment.id", "in", topIds), eb("comment.parentId", "in", topIds)]))
    .orderBy("comment.createdAt", "asc")
    .execute();

  const commentIds = rows.map((row) => row.id);
  const likeCounts = await db
    .selectFrom("commentLike")
    .select(["commentId", (eb) => eb.fn.countAll<string>().as("count")])
    .where("commentId", "in", commentIds)
    .groupBy("commentId")
    .execute();
  const likeCountById = new Map(likeCounts.map((row) => [row.commentId, Number(row.count)]));

  const likedByMe = currentUserId
    ? new Set(
        (
          await db
            .selectFrom("commentLike")
            .select("commentId")
            .where("userId", "=", currentUserId)
            .where("commentId", "in", commentIds)
            .execute()
        ).map((row) => row.commentId),
      )
    : new Set<string>();

  function toItem(row: (typeof rows)[number]): CommentItem {
    return {
      id: row.id,
      articleId: postId,
      parentId: row.parentId,
      body: row.body,
      likeCount: likeCountById.get(row.id) ?? 0,
      isLiked: likedByMe.has(row.id),
      createdAt: new Date(row.createdAt).toISOString(),
      timestamp: toRelativeTimestamp(new Date(row.createdAt)),
      isOwn: row.authorId === currentUserId,
      user: {
        id: row.authorId,
        name: row.authorName,
        initials: getInitials(row.authorName),
        color: colorForId(row.authorId),
        image: row.authorImage,
        profileHref: row.authorCode ? `/id/${row.authorCode}` : null,
        badgeSlug: row.authorBadgeSlug,
      },
      replies: [],
    };
  }

  const byId = new Map(rows.map((row) => [row.id, toItem(row)]));
  for (const row of rows) {
    if (row.parentId && byId.has(row.parentId)) {
      byId.get(row.parentId)!.replies.push(byId.get(row.id)!);
    }
  }
  // Back in the page's own order — the rows came out createdAt-asc so the
  // replies could be threaded, not in `sort` order.
  const comments = topIds.map((id) => byId.get(id)!).filter(Boolean);

  return { comments, totalCount, threadCount };
}
