import type { ExpressionBuilder } from "kysely";
import type { AvatarColor } from "@/lib/types";
import { colorForId } from "@/lib/feed-format";
import { isOnline } from "@/lib/presence";
import { getInitials } from "@/lib/user-display";
import { db } from "@/server/db/client";
import type { Database } from "@/server/db/schema";

export type FollowedWriterStatus = {
  id: string;
  name: string;
  initials: string;
  color: AvatarColor;
  image: string | null;
  profileHref: string | null;
  badgeSlug: string | null;
  isOnline: boolean;
  unreadPosts: number;
};

// Real per-account reads (`postRead`, 0018) — not the anonymous
// `postView`/visitorId used for the public view counter — is what makes
// "unread" mean something specific to *this* signed-in viewer rather than
// "some browser somewhere".
function unreadCountExpr(eb: ExpressionBuilder<Database, "follow">, viewerId: string) {
  return eb
    .selectFrom("post")
    .select((inner) => inner.fn.countAll<string>().as("count"))
    .whereRef("post.authorId", "=", "follow.followingId")
    .where("post.publishedAt", "is not", null)
    .where((inner) =>
      inner.not(
        inner.exists(
          inner
            .selectFrom("postRead")
            .select("postRead.postId")
            .whereRef("postRead.postId", "=", "post.id")
            .where("postRead.userId", "=", viewerId),
        ),
      ),
    )
    .as("unreadCount");
}

export async function getFollowedWritersWithStatus(
  viewerId: string,
): Promise<FollowedWriterStatus[]> {
  const rows = await db
    .selectFrom("follow")
    .innerJoin("user", "user.id", "follow.followingId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select((eb) => [
      "user.id as id",
      "user.name as name",
      "user.image as image",
      "user.lastSeenAt as lastSeenAt",
      "profile.code as code",
      "profile.verifiedCategory as badgeSlug",
      unreadCountExpr(eb, viewerId),
    ])
    .where("follow.followerId", "=", viewerId)
    // Strict role rule: the Following list is writers only.
    .where("profile.verifiedCategory", "is not", null)
    .orderBy("follow.createdAt", "desc")
    .execute();

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    initials: getInitials(row.name),
    color: colorForId(row.id),
    image: row.image,
    profileHref: row.code ? `/id/${row.code}` : null,
    badgeSlug: row.badgeSlug,
    isOnline: isOnline(row.lastSeenAt),
    unreadPosts: Number(row.unreadCount ?? 0),
  }));
}
