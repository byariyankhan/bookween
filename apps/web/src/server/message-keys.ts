// The public half of everyone's message key: published by their browser,
// handed to whoever needs to write to them.
//
// This module can only ever hold public points. There is no function here
// that reads or stores a private key, because there is no column for one —
// see 0074_message_encryption.ts. If a future change ever adds one, the
// encryption stops meaning anything.

import { db } from "@/server/db/client";
import type { PublicKeyJwk } from "@/lib/message-crypto";

/**
 * Store this user's public key, replacing whatever was there.
 *
 * Replacing rather than accumulating is the visible face of the trade-off
 * the founder chose: one key per person, so a new device starts a new key
 * and the old device's history stays only on the old device. Keeping every
 * key a person ever had would let the server hand a sender several
 * recipients to encrypt to, which is a different (and much larger) product.
 */
export async function publishMessageKey(userId: string, publicKeyJwk: PublicKeyJwk): Promise<void> {
  await db
    .insertInto("userMessageKey")
    .values({ userId, publicKeyJwk })
    .onConflict((oc) =>
      oc.column("userId").doUpdateSet({ publicKeyJwk, updatedAt: new Date() }),
    )
    .execute();
}

/**
 * The public key of whoever else is in this conversation, or null when they
 * have not opened Bookween since encryption existed.
 *
 * Scoped to a conversation on purpose: this is not a directory. Asking for
 * a key is asking to write to someone you are already talking to, so the
 * caller must be a participant and the answer is only ever about the other
 * participant.
 */
export async function getConversationKey(
  conversationId: string,
  userId: string,
): Promise<{ userId: string; publicKeyJwk: PublicKeyJwk | null } | null> {
  const other = await db
    .selectFrom("conversationParticipant as me")
    .innerJoin("conversationParticipant as them", "them.conversationId", "me.conversationId")
    .leftJoin("userMessageKey", "userMessageKey.userId", "them.userId")
    .select(["them.userId as otherUserId", "userMessageKey.publicKeyJwk"])
    .where("me.conversationId", "=", conversationId)
    .where("me.userId", "=", userId)
    .where("them.userId", "!=", userId)
    .executeTakeFirst();

  // null (the outer one) means "you are not in this conversation".
  // A row with publicKeyJwk null means "they are, but have no key yet" —
  // two different answers the caller must not confuse.
  if (!other) return null;
  return { userId: other.otherUserId, publicKeyJwk: other.publicKeyJwk ?? null };
}

/**
 * The public key of the other participant in each of this user's
 * conversations, keyed by conversation.
 *
 * Exists so the conversation list can decrypt its previews in one round
 * trip. Conversations whose counterpart has no key are simply absent — the
 * caller shows those rows without a preview rather than treating it as an
 * error.
 */
export async function getPeerMessageKeys(
  userId: string,
): Promise<Array<{ conversationId: string; publicKeyJwk: PublicKeyJwk }>> {
  const rows = await db
    .selectFrom("conversationParticipant as me")
    .innerJoin("conversationParticipant as them", "them.conversationId", "me.conversationId")
    .innerJoin("userMessageKey", "userMessageKey.userId", "them.userId")
    .select(["me.conversationId", "userMessageKey.publicKeyJwk"])
    .where("me.userId", "=", userId)
    .where("them.userId", "!=", userId)
    .execute();
  return rows.map((row) => ({
    conversationId: row.conversationId,
    publicKeyJwk: row.publicKeyJwk,
  }));
}

/** Whether this user has published a key at all — what the client checks before generating one. */
export async function hasMessageKey(userId: string): Promise<boolean> {
  const row = await db
    .selectFrom("userMessageKey")
    .select("userId")
    .where("userId", "=", userId)
    .executeTakeFirst();
  return row !== undefined;
}
