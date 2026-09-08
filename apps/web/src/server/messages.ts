import { sql } from "kysely";
import { uuidv7 } from "uuidv7";
import { isUuidLike } from "@/lib/uuid";
import { publishConversationEvent } from "@/server/message-events";
import type { ChatMessage } from "@/lib/messages";
import { avatarHexForId, formatShortRelativeTime } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { isOnline } from "@/lib/presence";
import { db } from "@/server/db/client";
import { isBlockedEitherWay } from "@/server/blocks";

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
  badgeSlug: string | null;
  otherUserId: string;
  online: boolean;
  lastSeenAt: string | null;
  time: string;
  preview: string;
  unread: boolean;
  // Message requests (0036): true while this viewer has not accepted a
  // stranger's first contact.
  isRequest: boolean;
  /** The last message is ciphertext; `preview` is empty and the client decrypts. */
  previewEncrypted: boolean;
  /** That ciphertext, for the client to decrypt. Null when the last message is plain. */
  previewCiphertext: string | null;
  // 0063 — THIS viewer muted the thread. Per-participant, so it never
  // reads as muted for the other person.
  muted: boolean;
  // Whether the caller sent the last message. The list row prefixes the
  // preview with "You: " off this, not off `unread` — a read conversation
  // is NOT the same as one you spoke in last, and the old guess printed
  // "You:" over the other person's words every time you read them.
  lastMessageFromMe: boolean;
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
      "cp.acceptedAt",
      "cp.mutedAt",
      "other.userId as otherUserId",
      "user.name as otherName",
      "user.image as otherImage",
      "user.lastSeenAt as otherLastSeenAt",
      "profile.code as otherCode",
      "profile.verifiedCategory as otherBadgeSlug",
    ])
    .where("cp.userId", "=", userId)
    .where("other.userId", "!=", userId)
    .execute();

  if (participantRows.length === 0) return [];

  const conversationIds = participantRows.map((row) => row.conversationId);
  const lastMessages = await db
    .selectFrom("message")
    .distinctOn("conversationId")
    .select(["conversationId", "senderId", "body", "createdAt", "encrypted"])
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
        badgeSlug: row.otherBadgeSlug,
        otherUserId: row.otherUserId,
        online: isOnline(row.otherLastSeenAt),
        lastSeenAt: row.otherLastSeenAt ? new Date(row.otherLastSeenAt).toISOString() : null,
        time: lastMessageAt ? formatShortRelativeTime(lastMessageAt) : "",
        // An encrypted last message has no preview the SERVER can write —
        // that is the whole point. The list decrypts it in the browser and
        // falls back to this line when it cannot (a message encrypted to a
        // key this device no longer has).
        preview: lastMessage?.encrypted ? "" : (lastMessage?.body ?? ""),
        previewEncrypted: Boolean(lastMessage?.encrypted),
        previewCiphertext: lastMessage?.encrypted ? lastMessage.body : null,
        unread,
        isRequest: row.acceptedAt === null,
        muted: row.mutedAt !== null,
        lastMessageFromMe: Boolean(lastMessage && lastMessage.senderId === userId),
        kind: "person" as const,
      },
      sortKey: lastMessageAt?.getTime() ?? 0,
    };
  });

  conversations.sort((a, b) => b.sortKey - a.sortKey);
  return conversations.map((row) => row.summary);
}

export async function isConversationParticipant(
  conversationId: string,
  userId: string,
): Promise<boolean> {
  return isParticipant(conversationId, userId);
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

// How many messages a thread opens with. Older history comes in on demand
// ("Load earlier") rather than all at once — a two-year-old conversation
// should not cost two years of rows to glance at.
export const MESSAGE_PAGE_SIZE = 60;

export type MessagePage = {
  messages: ChatMessage[];
  // True when there are messages older than the first one returned — the
  // client shows "Load earlier" off this instead of guessing from length.
  hasEarlier: boolean;
  /** ISO time the OTHER participant last read this thread, or null. */
  otherLastReadAt: string | null;
};

// A window of a conversation, never the whole thread:
//   - no cursor: the newest MESSAGE_PAGE_SIZE messages (opening the chat);
//   - `after`: only messages newer than that one (the 4-second poll — the
//     poll used to refetch the entire thread every tick, which is what a
//     2,000-message conversation would have paid every four seconds);
//   - `before`: the MESSAGE_PAGE_SIZE messages older than that one
//     ("Load earlier").
// A cursor is a message id. Ids are UUIDv7, but the order the thread is
// read in is createdAt, so the comparison is on (createdAt, id) — two
// messages in the same millisecond still page without a repeat or a gap.
export async function getMessagesForConversation(
  conversationId: string,
  userId: string,
  cursor: { after?: string; before?: string } = {},
): Promise<MessagePage | null> {
  if (!(await isParticipant(conversationId, userId))) return null;

  // How far the OTHER participant has read. Returned on every page so a
  // reopened thread shows the same read marks a live one does — a receipt
  // that only appears while the tab happens to be open is not a receipt.
  const otherRead = await db
    .selectFrom("conversationParticipant")
    .select("lastReadAt")
    .where("conversationId", "=", conversationId)
    .where("userId", "!=", userId)
    .executeTakeFirst();
  const otherLastReadAt = otherRead?.lastReadAt
    ? new Date(otherRead.lastReadAt).toISOString()
    : null;

  // A cursor that is not even uuid-shaped (ids are UUIDv7 text) is treated
  // as no cursor rather than sent into the query.
  const after = isUuidLike(cursor.after) ? cursor.after : undefined;
  const before = isUuidLike(cursor.before) ? cursor.before : undefined;
  const cursorId = after ?? before;
  let anchorExists = false;
  if (cursorId) {
    const anchor = await db
      .selectFrom("message")
      .select("id")
      .where("id", "=", cursorId)
      .where("conversationId", "=", conversationId)
      .executeTakeFirst();
    anchorExists = anchor !== undefined;
    // An unknown cursor (a message deleted under an open window) falls back
    // to the newest page rather than an error the client cannot act on.
  }
  // The anchor's createdAt is compared INSIDE the query, never read into a
  // JS Date and sent back: the column holds microseconds, a Date holds
  // milliseconds, and the round trip made the anchor itself "newer than"
  // its own truncated time — every poll returned the last message again.
  const anchorTuple = (id: string) =>
    sql`(select "createdAt", "id" from "message" where "id" = ${id})`;

  let query = db
    .selectFrom("message")
    .select(["id", "senderId", "body", "createdAt", "encrypted"])
    .where("conversationId", "=", conversationId);

  if (anchorExists && after) {
    const rows = await query
      .where(sql<boolean>`("message"."createdAt", "message"."id") > ${anchorTuple(after)}`)
      .orderBy("createdAt", "asc")
      .orderBy("id", "asc")
      .execute();
    return { messages: rows.map((row) => toChatMessage(row, userId)), hasEarlier: false, otherLastReadAt };
  }

  if (anchorExists && before) {
    query = query.where(
      sql<boolean>`("message"."createdAt", "message"."id") < ${anchorTuple(before)}`,
    );
  }
  // Newest first to take the tail, then flipped so the thread reads down.
  const rows = await query
    .orderBy("createdAt", "desc")
    .orderBy("id", "desc")
    .limit(MESSAGE_PAGE_SIZE + 1)
    .execute();
  const hasEarlier = rows.length > MESSAGE_PAGE_SIZE;
  const page = rows.slice(0, MESSAGE_PAGE_SIZE).reverse();
  return { messages: page.map((row) => toChatMessage(row, userId)), hasEarlier, otherLastReadAt };
}

function toChatMessage(
  row: { id: string; senderId: string; body: string; createdAt: Date; encrypted: boolean },
  userId: string,
): ChatMessage {
  return {
    id: row.id,
    from: row.senderId === userId ? "me" : "them",
    text: row.body,
    encrypted: row.encrypted,
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

export async function sendMessageToConversation(
  conversationId: string,
  senderId: string,
  body: string,
  // Set by the sender's browser. The server takes its word for it because
  // it has no way to check and no business trying: it cannot read either
  // kind. What it must not do is guess — a plaintext row marked encrypted
  // would render as an undecryptable message forever.
  encrypted = false,
): Promise<ChatMessage | null> {
  if (!(await isParticipant(conversationId, senderId))) return null;

  // A block severs messaging both ways — even in a conversation that
  // predates the block (block deletes the thread, but this is the
  // belt-and-suspenders guard for any race/leftover).
  const other = await db
    .selectFrom("conversationParticipant")
    .select("userId")
    .where("conversationId", "=", conversationId)
    .where("userId", "!=", senderId)
    .executeTakeFirst();
  if (other && (await isBlockedEitherWay(senderId, other.userId))) return null;

  const id = uuidv7();
  const createdAt = new Date();
  await db
    .insertInto("message")
    .values({ id, conversationId, senderId, body, createdAt, encrypted })
    .execute();

  // Replying to a request is accepting it — a person who answers a
  // stranger has plainly chosen to talk to them.
  await db
    .updateTable("conversationParticipant")
    .set({ acceptedAt: new Date() })
    .where("conversationId", "=", conversationId)
    .where("userId", "=", senderId)
    .where("acceptedAt", "is", null)
    .execute();

  // Written first, announced second — the row is the truth and the event
  // is only a shortcut past the poll. A failed publish costs a few seconds,
  // never a message.
  await publishConversationEvent(conversationId, {
    type: "message",
    id,
    senderId,
    text: body,
    encrypted,
    createdAt: createdAt.toISOString(),
  });

  return { id, from: "me", text: body, encrypted, createdAt: createdAt.toISOString() };
}

export async function markConversationRead(conversationId: string, userId: string): Promise<void> {
  const at = new Date();
  await db
    .updateTable("conversationParticipant")
    .set({ lastReadAt: at })
    .where("conversationId", "=", conversationId)
    .where("userId", "=", userId)
    .execute();

  await publishConversationEvent(conversationId, {
    type: "read",
    userId,
    at: at.toISOString(),
  });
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
): Promise<string | null> {
  // Can't start (or reopen) a conversation with someone a block exists
  // between — the caller surfaces this as a clear error.
  if (await isBlockedEitherWay(userId, otherUserId)) return null;

  const existing = await db
    .selectFrom("conversationParticipant as cp")
    .innerJoin("conversationParticipant as other", "other.conversationId", "cp.conversationId")
    .select("cp.conversationId")
    .where("cp.userId", "=", userId)
    .where("other.userId", "=", otherUserId)
    .executeTakeFirst();

  if (existing) return existing.conversationId;

  // First-contact policy (message requests, 0036): the new conversation
  // lands in the recipient's Requests tab unless there's already a real
  // relationship — they're friends, or the recipient follows the sender.
  // The sender's own side is always accepted (they initiated it).
  const [friendship, followsBack] = await Promise.all([
    db
      .selectFrom("friendRequest")
      .select("status")
      .where((eb) =>
        eb.or([
          eb.and([eb("requesterId", "=", userId), eb("addresseeId", "=", otherUserId)]),
          eb.and([eb("requesterId", "=", otherUserId), eb("addresseeId", "=", userId)]),
        ]),
      )
      .where("status", "=", "accepted")
      .executeTakeFirst(),
    db
      .selectFrom("follow")
      .select("followerId")
      .where("followerId", "=", otherUserId)
      .where("followingId", "=", userId)
      .executeTakeFirst(),
  ]);
  const hasRelationship = Boolean(friendship || followsBack);
  const now = new Date();

  const conversationId = uuidv7();
  await db.insertInto("conversation").values({ id: conversationId }).execute();
  await db
    .insertInto("conversationParticipant")
    .values([
      { conversationId, userId, lastReadAt: null, acceptedAt: now },
      { conversationId, userId: otherUserId, lastReadAt: null, acceptedAt: hasRelationship ? now : null },
    ])
    .execute();

  return conversationId;
}

// Accept or decline a message request. Accept marks the caller's own
// participant row; decline removes the whole conversation (messages
// included) for both sides — a declined stranger keeps no thread. Only a
// real participant can do either, and only while their side is still
// unaccepted (declining an established conversation is not a thing —
// that would be a delete-conversation feature, deliberately out of scope).
export async function respondToMessageRequest(
  conversationId: string,
  userId: string,
  action: "accept" | "decline",
): Promise<boolean> {
  const participant = await db
    .selectFrom("conversationParticipant")
    .select("acceptedAt")
    .where("conversationId", "=", conversationId)
    .where("userId", "=", userId)
    .executeTakeFirst();
  if (!participant || participant.acceptedAt !== null) return false;

  if (action === "accept") {
    await db
      .updateTable("conversationParticipant")
      .set({ acceptedAt: new Date() })
      .where("conversationId", "=", conversationId)
      .where("userId", "=", userId)
      .execute();
    return true;
  }

  await db.transaction().execute(async (trx) => {
    await trx.deleteFrom("message").where("conversationId", "=", conversationId).execute();
    await trx.deleteFrom("conversationParticipant").where("conversationId", "=", conversationId).execute();
    await trx.deleteFrom("conversation").where("id", "=", conversationId).execute();
  });
  return true;
}

// 07.04's Mute notifications. Per-participant (0063): muting silences the
// thread for the caller only. `muted: false` unmutes.
export async function setConversationMuted(
  conversationId: string,
  userId: string,
  muted: boolean,
): Promise<boolean> {
  const updated = await db
    .updateTable("conversationParticipant")
    .set({ mutedAt: muted ? new Date() : null })
    .where("conversationId", "=", conversationId)
    .where("userId", "=", userId)
    .returning("userId")
    .executeTakeFirst();
  return Boolean(updated);
}
