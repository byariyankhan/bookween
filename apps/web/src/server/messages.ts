import { sql } from "kysely";
import { uuidv7 } from "uuidv7";
import { isUuidLike } from "@/lib/uuid";
import { publishConversationEvent } from "@/server/message-events";
import { ownEnvelopeKey, type ChatMessage } from "@/lib/messages";
import { avatarHexForId, formatShortRelativeTime } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { isOnline } from "@/lib/presence";
import { db } from "@/server/db/client";
import { isBlockedEitherWay } from "@/server/blocks";

/**
 * The join value for "no device asked".
 *
 * A caller with no device id still gets its messages; it just has no envelope
 * to be given, so the join must match nothing. A null would make the ON clause
 * null rather than false, and Postgres would then... still not match — but
 * saying so with a value no device id can hold is clearer than relying on
 * three-valued logic to mean what we want. Device ids are
 * [A-Za-z0-9_-]{4,64}, so the parentheses and the space here are enough:
 * this string is valid Postgres text and can never be a real device id.
 */
const NO_DEVICE = "(no device)";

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
  /** Which device sealed the preview (0075); null for a pre-0075 message. */
  previewSenderDeviceId: string | null;
  /** The content key wrapped for the asking device; null when it was not addressed. */
  previewWrappedKey: string | null;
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

export async function getConversationsForUser(
  userId: string,
  // Which device is asking (0075), so each preview arrives with the envelope
  // addressed to it. Without this the list is a column of blanks on every
  // device but the one that happened to send the last message.
  deviceId: string | null = null,
  // The name this browser used to answer to, for one just moved off `legacy`.
  previousDeviceId: string | null = null,
): Promise<ConversationSummary[]> {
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
    // LEFT: a message with no envelope for this device is not an error, it is a
    // preview this device cannot open, and the list has to draw that.
    //
    // Two joins for the same reason as the thread's: a browser moved off the
    // shared `legacy` id still has envelopes filed under the old name, sealed
    // to the same key. Separate joins rather than one `in (...)`, which would
    // duplicate the row DISTINCT ON is picking from.
    .leftJoin("messageEnvelope as own", (join) =>
      join
        .onRef("own.messageId", "=", "message.id")
        .on("own.deviceId", "=", deviceId ?? NO_DEVICE),
    )
    .leftJoin("messageEnvelope as former", (join) =>
      join
        .onRef("former.messageId", "=", "message.id")
        .on("former.deviceId", "=", previousDeviceId ?? NO_DEVICE),
    )
    .distinctOn("message.conversationId")
    .select([
      "message.conversationId",
      "message.senderId",
      "message.body",
      "message.createdAt",
      "message.encrypted",
      "message.senderDeviceId",
      sql<string | null>`coalesce("own"."wrappedKey", "former"."wrappedKey")`.as("wrappedKey"),
    ])
    .where("message.conversationId", "in", conversationIds)
    .orderBy("message.conversationId")
    .orderBy("message.createdAt", "desc")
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
        lastMessageAt: lastMessageAt ? lastMessageAt.toISOString() : null,
        time: lastMessageAt ? formatShortRelativeTime(lastMessageAt) : "",
        // An encrypted last message has no preview the SERVER can write —
        // that is the whole point. The list decrypts it in the browser and
        // falls back to this line when it cannot (a message encrypted to a
        // key this device no longer has).
        preview: lastMessage?.encrypted ? "" : (lastMessage?.body ?? ""),
        previewEncrypted: Boolean(lastMessage?.encrypted),
        previewCiphertext: lastMessage?.encrypted ? lastMessage.body : null,
        // What this device needs to open that ciphertext: which device sealed
        // it, and the content key wrapped for this one. Null on either means
        // the row cannot be opened here, and the list says so rather than
        // showing base64.
        previewSenderDeviceId: lastMessage?.senderDeviceId ?? null,
        previewWrappedKey: lastMessage?.wrappedKey ?? null,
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
  // Which device is asking (0075). Its own envelope is joined in, so a thread
  // arrives ready to open rather than needing a second request per message.
  // Null means a caller that has not minted a device id yet; it still gets the
  // messages, just without the wrapped keys it could not use anyway.
  deviceId: string | null = null,
  // The id this device used to answer to, for a browser just moved off the
  // shared `legacy`. Envelopes under the old name were sealed to the same key,
  // so they are asked for too — see the join below.
  previousDeviceId: string | null = null,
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

  // TWO left joins, not one, and never a single `deviceId in (...)`: that
  // would match both rows for one message and return the message twice.
  //
  // The second is for the name this browser used to answer to. Until this
  // week every browser that predated 0075 called itself `legacy`, so two
  // people's browsers shared one envelope row and one of them was handed a
  // key sealed to the other. They have their own ids now, but the envelopes
  // written while they did not are still addressed to the old name — and
  // they were sealed to the same key, so they still open. Asking under both
  // names is what keeps that history readable instead of rewriting it.
  //
  // A LEFT join: a message with no envelope for this device is not an error,
  // it is a message this device cannot open, and the thread has to draw that.
  let query = db
    .selectFrom("message")
    .leftJoin("messageEnvelope as own", (join) =>
      join
        .onRef("own.messageId", "=", "message.id")
        .on("own.deviceId", "=", deviceId ?? NO_DEVICE),
    )
    .leftJoin("messageEnvelope as former", (join) =>
      join
        .onRef("former.messageId", "=", "message.id")
        .on("former.deviceId", "=", previousDeviceId ?? NO_DEVICE),
    )
    .select([
      "message.id",
      "message.senderId",
      "message.body",
      "message.createdAt",
      "message.encrypted",
      "message.senderDeviceId",
      // This device's own envelope wins; the old name is only ever a fallback
      // for what was written before it had one.
      sql<string | null>`coalesce("own"."wrappedKey", "former"."wrappedKey")`.as("wrappedKey"),
    ])
    .where("message.conversationId", "=", conversationId);

  if (anchorExists && after) {
    const rows = await query
      .where(sql<boolean>`("message"."createdAt", "message"."id") > ${anchorTuple(after)}`)
      .orderBy("message.createdAt", "asc")
      .orderBy("message.id", "asc")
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
    .orderBy("message.createdAt", "desc")
    .orderBy("message.id", "desc")
    .limit(MESSAGE_PAGE_SIZE + 1)
    .execute();
  const hasEarlier = rows.length > MESSAGE_PAGE_SIZE;
  const page = rows.slice(0, MESSAGE_PAGE_SIZE).reverse();
  return { messages: page.map((row) => toChatMessage(row, userId)), hasEarlier, otherLastReadAt };
}

function toChatMessage(
  row: {
    id: string;
    senderId: string;
    body: string;
    createdAt: Date;
    encrypted: boolean;
    senderDeviceId?: string | null;
    wrappedKey?: string | null;
  },
  userId: string,
): ChatMessage {
  return {
    id: row.id,
    from: row.senderId === userId ? "me" : "them",
    text: row.body,
    encrypted: row.encrypted,
    senderDeviceId: row.senderDeviceId ?? null,
    wrappedKey: row.wrappedKey ?? null,
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

export type MessageEnvelopeInput = { deviceId: string; wrappedKey: string };

export async function sendMessageToConversation(
  conversationId: string,
  senderId: string,
  body: string,
  // Set by the sender's browser. The server takes its word for it because
  // it has no way to check and no business trying: it cannot read either
  // kind. What it must not do is guess — a plaintext row marked encrypted
  // would render as an undecryptable message forever.
  encrypted = false,
  // 0075. Which device sealed it, and the content key wrapped once for every
  // OTHER device that may read it — both participants'. Empty for a plaintext
  // message and for anything written by a client that predates per-device keys.
  sealed: { senderDeviceId: string | null; envelopes: MessageEnvelopeInput[] } = {
    senderDeviceId: null,
    envelopes: [],
  },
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
  // One transaction: a message whose envelopes did not land is a message
  // nobody can open, and it would sit in the thread looking delivered.
  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto("message")
      .values({
        id,
        conversationId,
        senderId,
        body,
        createdAt,
        encrypted,
        senderDeviceId: sealed.senderDeviceId,
      })
      .execute();

    if (sealed.envelopes.length > 0) {
      await trx
        .insertInto("messageEnvelope")
        .values(
          sealed.envelopes.map((envelope) => ({
            messageId: id,
            deviceId: envelope.deviceId,
            wrappedKey: envelope.wrappedKey,
          })),
        )
        .execute();
    }
  });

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
    senderDeviceId: sealed.senderDeviceId,
    // Every envelope, not just the subscriber's: the channel is shared by both
    // participants and the stream does not know which device is listening. A
    // device cannot open an envelope addressed to another one — that is the
    // property the scheme rests on — so carrying them all costs a few hundred
    // bytes and saves a round trip on the hottest path in the product.
    envelopes: sealed.envelopes,
    createdAt: createdAt.toISOString(),
  });

  return {
    id,
    from: "me",
    text: body,
    encrypted,
    senderDeviceId: sealed.senderDeviceId,
    // The sender's OWN envelope, handed straight back.
    //
    // It was tempting to return null here on the grounds that a sender can
    // open anything it wrapped. It cannot, not from this reply alone: a
    // client that renders the returned row rather than the text it just
    // typed asks the same question of it as of any other message —
    // encrypted, sealed by a known device, no envelope for me? — and that is
    // exactly the shape of "sent before this device was authorized". The
    // Android thread drew that sentence on the sender's own message, one
    // second after sending it.
    //
    // So the row goes back complete, the way GET returns it. The device
    // already wrapped a key for itself (that is what lets it re-read its own
    // history after a restart); this just stops the reply from being the one
    // place that withholds it. Null only when a client sent no envelope for
    // itself, which is the honest answer for a client that cannot read it.
    wrappedKey: ownEnvelopeKey(sealed.senderDeviceId, sealed.envelopes),
    createdAt: createdAt.toISOString(),
  };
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
