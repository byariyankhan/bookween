import type { Transaction } from "kysely";
import { extractImageUrls } from "@/lib/tiptap-content";
import type { Database } from "@/server/db/schema";

type Trx = Transaction<Database>;

// The one shared definition of "this post is gone" — used by the author's
// own delete action AND the moderation remove action, so the two can never
// drift. No postId column anywhere has a real FK/cascade, so every table
// that points at a post has to be cleared here by hand; a table missed here
// leaves orphaned rows every other page then has to defend against. (The
// author-delete route used to carry its own inline copy of this list, which
// silently fell behind when postScore/postImpression/feedPreference/
// bookmarkFolderItem arrived — that gap is why this module exists.)
export async function deletePostRows(trx: Trx, postId: string): Promise<void> {
  const comments = await trx.selectFrom("comment").select("id").where("postId", "=", postId).execute();
  if (comments.length > 0) {
    await trx
      .deleteFrom("commentLike")
      .where("commentId", "in", comments.map((comment) => comment.id))
      .execute();
  }

  await trx.deleteFrom("comment").where("postId", "=", postId).execute();
  await trx.deleteFrom("bookmarkFolderItem").where("postId", "=", postId).execute();
  await trx.deleteFrom("bookmark").where("postId", "=", postId).execute();
  await trx.deleteFrom("postRead").where("postId", "=", postId).execute();
  await trx.deleteFrom("postReaction").where("postId", "=", postId).execute();
  await trx.deleteFrom("postScore").where("postId", "=", postId).execute();
  await trx.deleteFrom("postImpression").where("postId", "=", postId).execute();
  await trx.deleteFrom("feedPreference").where("postId", "=", postId).execute();
  // Engagement notifications ("liked your article…") make no sense once the
  // post is gone — but moderation OUTCOME notifications are records about a
  // report, not about the post, and must survive its deletion (otherwise
  // removing a reported article would erase the very notifications telling
  // people what happened to it). Their postId dangles harmlessly: the
  // notifications query left-joins post, so they just render without a link.
  await trx
    .deleteFrom("notification")
    .where("postId", "=", postId)
    .where("type", "not in", ["report_resolved", "report_dismissed", "content_removed"])
    .execute();
  await trx.deleteFrom("post").where("id", "=", postId).execute();
}

// Deleting a comment takes its one level of replies (0009's deliberate
// non-recursive structure) and every like on any of them — the author's
// own delete used to leave commentLike orphans behind.
export async function deleteCommentRows(trx: Trx, commentId: string): Promise<void> {
  const replies = await trx.selectFrom("comment").select("id").where("parentId", "=", commentId).execute();
  const commentIds = [commentId, ...replies.map((reply) => reply.id)];

  await trx.deleteFrom("commentLike").where("commentId", "in", commentIds).execute();
  await trx.deleteFrom("comment").where("parentId", "=", commentId).execute();
  await trx.deleteFrom("comment").where("id", "=", commentId).execute();
}

// Every R2 object a post owns: its cover plus every image inserted into the
// body. Called AFTER the delete transaction commits — see the author-delete
// route's reasoning: an orphaned object on a transient storage error is a
// smaller problem than reporting a failed delete that actually succeeded.
export function postImageUrls(post: { coverImageUrl: string | null; content: unknown }): string[] {
  return [...(post.coverImageUrl ? [post.coverImageUrl] : []), ...extractImageUrls(post.content)];
}
