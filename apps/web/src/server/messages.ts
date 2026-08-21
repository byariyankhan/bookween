import { uuidv7 } from "uuidv7";
import type { ChatMessage } from "@/lib/fixtures/messages";
import { avatarHexForId, formatShortRelativeTime } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { isOnline } from "@/lib/presence";
import { db } from "@/server/db/client";

// Deliberately not `MessageConversation` from the fixtures file — that type
// bundles a full `messages` array in with the summary, but the list view
// only ever needs the summary (see MessagesSystem's separate
// `messagesByConversation` state, fetched lazily per conversation).
export type ConversationSummary = {
  id: string;
  name: string;
  initials: string;
  // Literal hex, not the `AvatarColor` 1-12 enum — this renders via an
  // inline `style` (matching the fixture's `MessageConversation.color`),
  // not the Tailwind `bg-avatar-N` classes `colorForId` is meant for.
  color: string;
  image: string | null;
  // `/id/{code}` profile link for the other participant — null if their
  // profile row is somehow missing (see the leftJoin below).
  profileHref: string | null;
  online: boolean;
  lastSeenAt: string | null;
  time: string;
  preview: string;
  unread: boolean;
  kind: "person";
};

export async function getConversationsForUser(userId: string): Promise<ConversationSummary[]> {
  const participantRows = await db
    .selectFrom("conversationParticipant as cp")
    .innerJoin("conversationParticipant as other", "other.conversationId", "cp.conversationId")
    .innerJoin("user", "user.id", "other.userId")
    .leftJoin("profile", "profile.userId", "other.userId")
    .select([
      "cp.conversationId",
      "cp.lastReadAt",
      "other.userId as otherUserId",
      "user.name as otherName",
      "user.image as otherImage",
      "user.lastSeenAt as otherLastSeenAt",
      "profile.code as otherCode",
    ])
    .where("cp.userId", "=", userId)
    .where("other.userId", "!=", userId)
    .execute();

  if (participantRows.length === 0) return [];

  const conversationIds = participantRows.map((row) => row.conversationId);
  const lastMessages = await db
    .selectFrom("message")
    .distinctOn("conversationId")
    .select(["conversationId", "senderId", "body", "createdAt"])
    .where("conversationId", "in", conversationIds)
    .orderBy("conversationId")
    .orderBy("createdAt", "desc")
    .execute();
  const lastMessageByConversation = new Map(lastMessages.map((row) => [row.conversationId, row]));

  const conversations = participantRows.map((row) => {
    const lastMessage = lastMessageByConversation.get(row.conversationId);
    const lastMessageAt = lastMessage ? new Date(lastMessage.createdAt) : null;
    const lastReadAt = row.lastReadAt ? new Date(row.lastReadAt) : null;
    const unread = Boolean(
      lastMessage && lastMessage.senderId !== userId && (!lastReadAt || lastReadAt < lastMessageAt!),
    );

    return {
      summary: {
        id: row.conversationId,
        name: row.otherName,
        initials: getInitials(row.otherName),
        color: avatarHexForId(row.otherUserId),
        image: row.otherImage,
        profileHref: row.otherCode ? `/id/${row.otherCode}` : null,
        online: isOnline(row.otherLastSeenAt),
        lastSeenAt: row.otherLastSeenAt ? new Date(row.otherLastSeenAt).toISOString() : null,
        time: lastMessageAt ? formatShortRelativeTime(lastMessageAt) : "",
        preview: lastMessage?.body ?? "",
        unread,
        kind: "person" as const,
      },
      sortKey: lastMessageAt?.getTime() ?? 0,
    };
  });

  conversations.sort((a, b) => b.sortKey - a.sortKey);
  return conversations.map((row) => row.summary);
}

async function isParticipant(conversationId: string, userId: string): Promise<boolean> {
  const row = await db
    .selectFrom("conversationParticipant")
    .select("userId")
    .where("conversationId", "=", conversationId)
    .where("userId", "=", userId)
    .executeTakeFirst();
  return row !== undefined;
}

export async function getMessagesForConversation(
  conversationId: string,
  userId: string,
): Promise<ChatMessage[] | null> {
  if (!(await isParticipant(conversationId, userId))) return null;

  const rows = await db
    .selectFrom("message")
    .select(["id", "senderId", "body"])
    .where("conversationId", "=", conversationId)
    .orderBy("createdAt", "asc")
    .execute();

  return rows.map((row) => ({
    id: row.id,
    from: row.senderId === userId ? "me" : "them",
    text: row.body,
  }));
}

export async function sendMessageToConversation(
  conversationId: string,
  senderId: string,
  body: string,
): Promise<ChatMessage | null> {
  if (!(await isParticipant(conversationId, senderId))) return null;

  const id = uuidv7();
  await db.insertInto("message").values({ id, conversationId, senderId, body }).execute();

  return { id, from: "me", text: body };
}

export async function markConversationRead(conversationId: string, userId: string): Promise<void> {
  await db
    .updateTable("conversationParticipant")
    .set({ lastReadAt: new Date() })
    .where("conversationId", "=", conversationId)
    .where("userId", "=", userId)
    .execute();
}

// No unique constraint enforces "at most one conversation per pair" — two
// concurrent first-message clicks between the same two people could each
// create their own conversation row. Unlike the draft-autosave race (a
// crashing primary-key violation), the worst case here is just a duplicate,
// harmless conversation, so it isn't worth an atomic upsert for how rarely
// "message this person for the first time" actually races.
export async function findOrCreateConversation(
  userId: string,
  otherUserId: string,
): Promise<string> {
  const existing = await db
    .selectFrom("conversationParticipant as cp")
    .innerJoin("conversationParticipant as other", "other.conversationId", "cp.conversationId")
    .select("cp.conversationId")
    .where("cp.userId", "=", userId)
    .where("other.userId", "=", otherUserId)
    .executeTakeFirst();

  if (existing) return existing.conversationId;

  const conversationId = uuidv7();
  await db.insertInto("conversation").values({ id: conversationId }).execute();
  await db
    .insertInto("conversationParticipant")
    .values([
      { conversationId, userId, lastReadAt: null },
      { conversationId, userId: otherUserId, lastReadAt: null },
    ])
    .execute();

  return conversationId;
}
