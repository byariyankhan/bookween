import type { CommentItem } from "@/lib/fixtures/comments";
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

export async function getCommentsForPost(
  postId: string,
  currentUserId: string | null,
): Promise<{ comments: CommentItem[]; totalCount: number }> {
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
    .orderBy("comment.createdAt", "asc")
    .execute();

  if (rows.length === 0) {
    return { comments: [], totalCount: 0 };
  }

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
  const topLevel: CommentItem[] = [];

  for (const row of rows) {
    const item = byId.get(row.id)!;
    if (row.parentId && byId.has(row.parentId)) {
      byId.get(row.parentId)!.replies.push(item);
    } else {
      topLevel.push(item);
    }
  }

  return { comments: topLevel, totalCount: rows.length };
}
