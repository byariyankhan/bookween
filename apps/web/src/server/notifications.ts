import { uuidv7 } from "uuidv7";
import type { NotificationItem, NotificationSection } from "@/lib/fixtures/notifications";
import { avatarHexForId, formatShortRelativeTime } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { db } from "@/server/db/client";
import { getFriendIdSets } from "@/server/friends";
import { isMutableNotificationType } from "@/lib/notification-prefs";

type CreateNotificationInput = {
  recipientId: string;
  actorId: string;
  type:
    | "follow"
    | "comment"
    | "like"
    | "friend_request"
    | "friend_accept"
    | "verification_approved"
    | "verification_rejected"
    // Nothing creates these two any more — they announced the outcome of a
    // Partner Program application, and there are no applications under the
    // model that replaced it (0059). They stay in the union because
    // notification rows written before that are still in the table and
    // still have to render; removing the types would blank them out.
    | "monetization_approved"
    | "monetization_rejected"
    | "report_resolved"
    | "report_dismissed"
    | "content_removed";
  postId?: string;
  commentBody?: string;
};

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  // Nobody gets notified about their own actions — every call site already
  // guards this at the point where it'd otherwise apply (e.g. commenting on
  // your own post), but enforcing it here too means a future call site can't
  // forget to.
  if (input.recipientId === input.actorId) return;

  // 11.08 — a type the recipient switched off is not written at all,
  // rather than written and hidden. A notification that exists but is
  // never shown still lights up a badge count somewhere eventually, and
  // "off" should mean the thing did not happen to you.
  //
  // Only the social types can be muted (lib/notification-prefs.ts), so a
  // decision about someone's account always lands however they have this
  // set.
  if (isMutableNotificationType(input.type)) {
    const prefs = await db
      .selectFrom("profile")
      .select("mutedNotificationTypes")
      .where("userId", "=", input.recipientId)
      .executeTakeFirst();
    if (prefs?.mutedNotificationTypes?.includes(input.type)) return;
  }

  await db
    .insertInto("notification")
    .values({
      id: uuidv7(),
      recipientId: input.recipientId,
      actorId: input.actorId,
      type: input.type,
      postId: input.postId ?? null,
      commentBody: input.commentBody?.slice(0, 200) ?? null,
    })
    .execute();
}

function sectionFor(date: Date): NotificationSection {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (date >= startOfToday) return "today";

  const weekAgo = new Date(startOfToday);
  weekAgo.setDate(weekAgo.getDate() - 7);
  if (date >= weekAgo) return "this-week";

  return "earlier";
}

export async function getNotificationsForUser(
  recipientId: string,
  limit = 50,
): Promise<NotificationItem[]> {
  const rows = await db
    .selectFrom("notification")
    .innerJoin("user", "user.id", "notification.actorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .leftJoin("post", "post.id", "notification.postId")
    .select([
      "notification.id",
      "notification.type",
      "notification.commentBody",
      "notification.isRead",
      "notification.createdAt",
      "user.id as actorId",
      "user.name as actorName",
      "user.image as actorImage",
      "profile.code as actorCode",
      "profile.verifiedCategory as actorBadgeSlug",
      "post.slug as postSlug",
      "post.title as postTitle",
    ])
    .where("notification.recipientId", "=", recipientId)
    .orderBy("notification.createdAt", "desc")
    .limit(limit)
    .execute();

  // A friend_request notification is a historical record — the request it
  // announced may already be accepted, declined, or superseded. The inline
  // Confirm/Cancel actions must only ever appear while the sender's request
  // is *still actually pending*, so recompute that live, in one batched
  // query for every friend_request sender in this page of notifications.
  // Without this, a stale notification's Cancel button would silently
  // delete an already-accepted friendship (the DELETE endpoint removes
  // whatever row exists between the two users, by design).
  const friendRequestSenderIds = [
    ...new Set(rows.filter((row) => row.type === "friend_request").map((row) => row.actorId)),
  ];
  const pendingSenders = new Set<string>();
  if (friendRequestSenderIds.length > 0) {
    const pendingRows = await db
      .selectFrom("friendRequest")
      .select("requesterId")
      .where("addresseeId", "=", recipientId)
      .where("requesterId", "in", friendRequestSenderIds)
      .where("status", "=", "pending")
      .execute();
    for (const row of pendingRows) pendingSenders.add(row.requesterId);
  }

  // Mutual friends for the requests that are still pending (Figma
  // 04.06.02). Only those: on a request already accepted or declined the
  // number answers a question nobody is being asked any more. Same batched
  // computation the friends page uses, so the two cannot disagree.
  const mutualsBySender = new Map<
    string,
    { count: number; previews: { id: string; name: string; image: string | null }[] }
  >();
  if (pendingSenders.size > 0) {
    const senderIds = [...pendingSenders];
    const friendSets = await getFriendIdSets([recipientId, ...senderIds]);
    const mine = friendSets.get(recipientId) ?? new Set<string>();
    const previewIds = new Set<string>();
    const idsBySender = new Map<string, string[]>();
    for (const senderId of senderIds) {
      const theirs = friendSets.get(senderId) ?? new Set<string>();
      const shared = [...theirs].filter((id) => mine.has(id));
      idsBySender.set(senderId, shared);
      for (const id of shared.slice(0, 2)) previewIds.add(id);
    }
    const previewUsers =
      previewIds.size > 0
        ? await db
            .selectFrom("user")
            .select(["id", "name", "image"])
            .where("id", "in", [...previewIds])
            .execute()
        : [];
    const previewById = new Map(previewUsers.map((user) => [user.id, user]));
    for (const senderId of senderIds) {
      const shared = idsBySender.get(senderId) ?? [];
      mutualsBySender.set(senderId, {
        count: shared.length,
        previews: shared
          .slice(0, 2)
          .map((id) => previewById.get(id))
          .filter((user): user is { id: string; name: string; image: string | null } =>
            Boolean(user),
          ),
      });
    }
  }

  // Staff decision notifications (verification/monetization approved or
  // rejected) are written with actorId = the recipient themselves — the
  // deciding admin lives in adminUser (0052), not `user`, so there is no
  // site account to join to. Rendering the recipient's own name as the
  // "from" line would read absurdly ("You approved your application"), so
  // these present as from Bookween itself.
  const isDecisionType = (type: string) =>
    type === "verification_approved" ||
    type === "verification_rejected" ||
    type === "monetization_approved" ||
    type === "monetization_rejected" ||
    type === "report_resolved" ||
    type === "report_dismissed" ||
    type === "content_removed";

  return rows.map((row) => {
    const createdAt = new Date(row.createdAt);
    return {
      id: row.id,
      type: row.type,
      fromUser: isDecisionType(row.type)
        ? {
            id: row.actorId,
            username: "",
            name: "Bookween",
            initials: "B",
            avatarColor: "#0f6b57",
            image: null,
            badgeSlug: null,
          }
        : {
            id: row.actorId,
            // Real profile URL is `/id/{code}` (see notificationHref's follow
            // branch in NotificationsSystem) — reusing the `username` slot
            // rather than adding a new field to an already-shared fixture type.
            username: row.actorCode ?? "",
            name: row.actorName,
            initials: getInitials(row.actorName),
            avatarColor: avatarHexForId(row.actorId),
            image: row.actorImage,
            badgeSlug: row.actorBadgeSlug,
          },
      targetArticle:
        row.postSlug && row.postTitle ? { id: row.postSlug, title: row.postTitle } : null,
      commentPreview: row.commentBody,
      time: formatShortRelativeTime(createdAt),
      isRead: row.isRead,
      section: sectionFor(createdAt),
      ...(row.type === "friend_request"
        ? {
            friendRequestPending: pendingSenders.has(row.actorId),
            mutualCount: mutualsBySender.get(row.actorId)?.count ?? 0,
            mutualPreviews: mutualsBySender.get(row.actorId)?.previews ?? [],
          }
        : {}),
    };
  });
}
