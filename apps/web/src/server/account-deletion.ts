import { extractImageUrls } from "@/lib/tiptap-content";
import { db } from "@/server/db/client";
import { deletePublicObjects, isObjectStorageConfigured } from "@/server/storage";
import { deleteVerificationObjects } from "@/server/verification-storage";

// Complete removal of a user's application data, run from Better-Auth's
// `user.deleteUser.beforeDelete` hook (src/server/auth.ts) — Better-Auth
// itself only deletes the `user`/`session`/`account` auth rows, and none
// of this app's tables have FK cascades (deliberate schema convention), so
// every app-owned row has to be cleaned up here explicitly.
//
// DB rows are removed in one transaction; storage objects (R2) are removed
// after it commits — a storage failure must not resurrect the account, and
// the account being gone matters more than a transiently-orphaned image
// (the same accepted trade-off as the post-delete flow).
export async function deleteAllUserData(userId: string): Promise<void> {
  // Gather everything that needs storage-side cleanup before the rows go.
  const [user, posts, verificationDocs] = await Promise.all([
    db.selectFrom("user").select(["image", "email"]).where("id", "=", userId).executeTakeFirst(),
    db
      .selectFrom("post")
      .select(["id", "coverImageUrl", "content"])
      .where("authorId", "=", userId)
      .execute(),
    db
      .selectFrom("verificationDocument")
      .select("storageKey")
      .where("uploaderId", "=", userId)
      .execute(),
  ]);

  const postIds = posts.map((post) => post.id);
  const publicUrls: string[] = [];
  if (user?.image) publicUrls.push(user.image);
  for (const post of posts) {
    if (post.coverImageUrl) publicUrls.push(post.coverImageUrl);
    publicUrls.push(...extractImageUrls(post.content));
  }

  await db.transaction().execute(async (trx) => {
    // 1. The user's own posts, with the same full cascade the post-delete
    //    endpoint performs (no FKs anywhere — every table is explicit).
    if (postIds.length > 0) {
      await trx
        .deleteFrom("commentLike")
        .where("commentId", "in", (eb) =>
          eb.selectFrom("comment").select("comment.id").where("comment.postId", "in", postIds),
        )
        .execute();
      await trx.deleteFrom("comment").where("postId", "in", postIds).execute();
      await trx.deleteFrom("bookmark").where("postId", "in", postIds).execute();
      await trx.deleteFrom("postRead").where("postId", "in", postIds).execute();
      await trx.deleteFrom("postReaction").where("postId", "in", postIds).execute();
      await trx.deleteFrom("notification").where("postId", "in", postIds).execute();
      await trx.deleteFrom("post").where("id", "in", postIds).execute();
    }

    // 2. The user's comments on other people's posts — including replies
    //    other people made under them (a reply with a deleted parent would
    //    silently vanish from the thread tree anyway).
    await trx
      .deleteFrom("commentLike")
      .where("commentId", "in", (eb) =>
        eb
          .selectFrom("comment")
          .select("comment.id")
          .where((inner) =>
            inner.or([
              inner("comment.authorId", "=", userId),
              inner(
                "comment.parentId",
                "in",
                inner.selectFrom("comment as parent").select("parent.id").where("parent.authorId", "=", userId),
              ),
            ]),
          ),
      )
      .execute();
    await trx
      .deleteFrom("comment")
      .where(
        "parentId",
        "in",
        (eb) => eb.selectFrom("comment as parent").select("parent.id").where("parent.authorId", "=", userId),
      )
      .execute();
    await trx.deleteFrom("comment").where("authorId", "=", userId).execute();
    await trx.deleteFrom("commentLike").where("userId", "=", userId).execute();

    // 3. The user's likes on other posts — keep the denormalized
    //    `likeCount` honest by decrementing before the rows go.
    const likedPosts = await trx
      .selectFrom("postReaction")
      .select("postId")
      .where("userId", "=", userId)
      .where("value", "=", "like")
      .execute();
    for (const { postId } of likedPosts) {
      await trx
        .updateTable("post")
        .set((eb) => ({ likeCount: eb("likeCount", "-", 1) }))
        .where("id", "=", postId)
        .execute();
    }
    await trx.deleteFrom("postReaction").where("userId", "=", userId).execute();
    await trx.deleteFrom("postRead").where("userId", "=", userId).execute();
    await trx.deleteFrom("bookmark").where("userId", "=", userId).execute();
    await trx.deleteFrom("bookmarkFolder").where("userId", "=", userId).execute();

    // 4. Social graph + notifications, both directions.
    await trx
      .deleteFrom("follow")
      .where((eb) => eb.or([eb("followerId", "=", userId), eb("followingId", "=", userId)]))
      .execute();
    await trx
      .deleteFrom("friendRequest")
      .where((eb) => eb.or([eb("requesterId", "=", userId), eb("addresseeId", "=", userId)]))
      .execute();
    await trx
      .deleteFrom("notification")
      .where((eb) => eb.or([eb("recipientId", "=", userId), eb("actorId", "=", userId)]))
      .execute();

    // 5. Conversations the user was part of — removed entirely for both
    //    sides (a half-deleted thread would leak the deleted account's
    //    messages to the other participant indefinitely).
    const conversationIds = (
      await trx
        .selectFrom("conversationParticipant")
        .select("conversationId")
        .where("userId", "=", userId)
        .execute()
    ).map((row) => row.conversationId);
    if (conversationIds.length > 0) {
      await trx.deleteFrom("message").where("conversationId", "in", conversationIds).execute();
      await trx.deleteFrom("conversationParticipant").where("conversationId", "in", conversationIds).execute();
      await trx.deleteFrom("conversation").where("id", "in", conversationIds).execute();
    }

    // 6. Verification, reports, tickets, profile.
    await trx.deleteFrom("verificationDocument").where("uploaderId", "=", userId).execute();
    await trx.deleteFrom("verificationApplication").where("userId", "=", userId).execute();
    await trx.deleteFrom("verificationAuditLog").where("actorId", "=", userId).execute();
    await trx.deleteFrom("report").where("reporterId", "=", userId).execute();
    await trx.deleteFrom("supportTicket").where("userId", "=", userId).execute();
    await trx.deleteFrom("profile").where("userId", "=", userId).execute();

    // 7. Auth-side leftovers Better-Auth's password-path delete doesn't
    //    remove itself: credential accounts and pending OTP rows.
    await trx.deleteFrom("account").where("userId", "=", userId).execute();
    if (user?.email) {
      await trx.deleteFrom("verification").where("identifier", "like", `%${user.email}%`).execute();
    }
  });

  // Storage cleanup after the data is gone — best-effort.
  try {
    if (isObjectStorageConfigured() && publicUrls.length > 0) {
      await deletePublicObjects(publicUrls);
    }
    await deleteVerificationObjects(verificationDocs.map((doc) => doc.storageKey));
  } catch (error) {
    console.error("[account-deletion] storage cleanup failed (rows already deleted)", error);
  }
}
