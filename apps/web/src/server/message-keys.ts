// The public half of every DEVICE's message key: published by that device,
// handed to whoever needs to write to it.
//
// This module can only ever hold public points. There is no function here that
// reads or stores a private key, because there is no column for one — see
// 0074_message_encryption.ts and 0075_per_device_message_keys.ts. If a future
// change ever adds one, the encryption stops meaning anything.

import { db } from "@/server/db/client";
import type { DeviceKey, PublicKeyJwk } from "@/lib/message-crypto";

/**
 * Store this device's public key.
 *
 * Per device, not per person. Until 0075 this replaced the user's single row,
 * which meant a reader with a phone and a laptop silently lost the ability to
 * read on whichever one they had used less recently — fine while a browser was
 * the only client, and wrong the day an app ships.
 *
 * A user can only ever write their OWN key: the row is keyed by the session's
 * user id and the body is not consulted for identity.
 */
/**
 * How many devices one person may have at once.
 *
 * There has to be a number, because every send wraps the content key once per
 * device: without a cap, an account that accumulated a hundred stale browsers
 * would make every message it receives a hundred wraps, and the cost lands on
 * whoever is writing to them. Ten is generous for a real person — a phone, a
 * tablet, a laptop, a work machine and room to spare — and the ones retired are
 * always the least recently seen, which is to say the browsers nobody opens.
 *
 * Decided now rather than after it is an incident. Retiring a device makes the
 * messages already sealed for it unreadable there, exactly as revoking one
 * does; that is the honest cost of the cap and it is why the number is not tight.
 */
const MAX_DEVICES_PER_USER = 10;

export async function publishMessageKey(
  userId: string,
  deviceId: string,
  publicKeyJwk: PublicKeyJwk,
  label?: string | null,
  // The id this browser used to answer to, when it is moving off the shared
  // `legacy`. Its row is RENAMED, never duplicated: a second row for one
  // browser means a second envelope per message, and the one under `legacy`
  // would still be addressed to a name another person's browser answers to.
  //
  // Only ever the caller's OWN row — the update is scoped by the session's
  // user id, so this cannot reach into anybody else's devices.
  replaces?: string | null,
): Promise<void> {
  const now = new Date();
  await db.transaction().execute(async (trx) => {
    if (replaces && replaces !== deviceId) {
      // Renamed first, so the insert below lands on the row this browser
      // already owned and updates it rather than adding a twin. A browser that
      // has already done this finds nothing to rename, which is the whole
      // check: the operation is safe to repeat on every page load.
      await trx
        .updateTable("userMessageKey")
        .set({ deviceId, updatedAt: now })
        .where("userId", "=", userId)
        .where("deviceId", "=", replaces)
        // Never over the top of a row this browser already has under its new
        // name: that would be two rows colliding on the primary key.
        .where(({ not, exists, selectFrom }) =>
          not(
            exists(
              selectFrom("userMessageKey as existing")
                .select("existing.deviceId")
                .whereRef("existing.userId", "=", "userMessageKey.userId")
                .where("existing.deviceId", "=", deviceId),
            ),
          ),
        )
        .execute();
    }

    await trx
      .insertInto("userMessageKey")
      .values({ userId, deviceId, publicKeyJwk, label: label ?? null, lastSeenAt: now })
      .onConflict((oc) =>
        oc.columns(["userId", "deviceId"]).doUpdateSet({
          publicKeyJwk,
          updatedAt: now,
          lastSeenAt: now,
          // A device that has since learned its own name may set one; one that
          // has not must not erase the name it gave before.
          ...(label ? { label } : {}),
        }),
      )
      .execute();

    // Retire the oldest beyond the cap. In the same transaction as the insert,
    // so the count can never be read between the two and let a device slip past.
    const devices = await trx
      .selectFrom("userMessageKey")
      .select("deviceId")
      .where("userId", "=", userId)
      .orderBy("lastSeenAt", "desc")
      .orderBy("deviceId", "desc")
      .execute();

    const retire = devices.slice(MAX_DEVICES_PER_USER).map((row) => row.deviceId);
    if (retire.length > 0) {
      await trx
        .deleteFrom("userMessageKey")
        .where("userId", "=", userId)
        .where("deviceId", "in", retire)
        .execute();
    }
  });
}

export type ConversationDeviceKeys = {
  /** The other participant, and every device they can read on. */
  peer: { userId: string; devices: DeviceKey[] };
  /**
   * This user's OTHER devices — never the one asking.
   *
   * A sender must wrap for these too, or a message written on a laptop is
   * unreadable on the same person's phone. The asking device is excluded
   * because it needs no envelope of its own: ECDH is symmetric, so it can open
   * any envelope it wrapped.
   */
  ownOtherDevices: DeviceKey[];
};

/**
 * Everyone who may read the next message in this conversation.
 *
 * Scoped to a conversation on purpose: this is not a directory. Asking for keys
 * is asking to write to someone you are already talking to, so the caller must
 * be a participant, and the answer is only ever about that conversation.
 *
 * Returns null when the caller is not a participant — a different answer from
 * a participant with no devices yet, and the caller must not confuse them.
 */
export async function getConversationDeviceKeys(
  conversationId: string,
  userId: string,
  askingDeviceId: string | null,
): Promise<ConversationDeviceKeys | null> {
  const other = await db
    .selectFrom("conversationParticipant as me")
    .innerJoin("conversationParticipant as them", "them.conversationId", "me.conversationId")
    .select("them.userId as otherUserId")
    .where("me.conversationId", "=", conversationId)
    .where("me.userId", "=", userId)
    .where("them.userId", "!=", userId)
    .executeTakeFirst();

  if (!other) return null;

  const rows = await db
    .selectFrom("userMessageKey")
    .select(["userId", "deviceId", "publicKeyJwk"])
    .where("userId", "in", [userId, other.otherUserId])
    .execute();

  return {
    peer: {
      userId: other.otherUserId,
      devices: rows
        .filter((row) => row.userId === other.otherUserId)
        .map((row) => ({ deviceId: row.deviceId, publicKeyJwk: row.publicKeyJwk })),
    },
    ownOtherDevices: rows
      .filter((row) => row.userId === userId && row.deviceId !== askingDeviceId)
      .map((row) => ({ deviceId: row.deviceId, publicKeyJwk: row.publicKeyJwk })),
  };
}

/**
 * Every device of both participants in each of this user's conversations.
 *
 * Exists so the conversation list can decrypt its previews in one round trip.
 * Both sides are needed, not just the peer's: the last message in a thread is
 * as often the reader's own, and opening one's own message means deriving
 * against the device its envelope was addressed to.
 */
export async function getConversationPeerDevices(
  userId: string,
): Promise<Array<{ conversationId: string; devices: DeviceKey[] }>> {
  const rows = await db
    .selectFrom("conversationParticipant as me")
    .innerJoin("conversationParticipant as them", "them.conversationId", "me.conversationId")
    .innerJoin("userMessageKey", "userMessageKey.userId", "them.userId")
    .select(["me.conversationId", "userMessageKey.deviceId", "userMessageKey.publicKeyJwk"])
    .where("me.userId", "=", userId)
    .execute();

  const byConversation = new Map<string, DeviceKey[]>();
  for (const row of rows) {
    const devices = byConversation.get(row.conversationId) ?? [];
    devices.push({ deviceId: row.deviceId, publicKeyJwk: row.publicKeyJwk });
    byConversation.set(row.conversationId, devices);
  }
  return [...byConversation].map(([conversationId, devices]) => ({ conversationId, devices }));
}

/** Whether this particular device has published a key — what a browser checks on load. */
export async function hasMessageKey(userId: string, deviceId: string): Promise<boolean> {
  const row = await db
    .selectFrom("userMessageKey")
    .select("userId")
    .where("userId", "=", userId)
    .where("deviceId", "=", deviceId)
    .executeTakeFirst();
  return row !== undefined;
}

/** The reader's own devices, for the screen where they can see and remove one. */
export async function listUserDevices(userId: string): Promise<
  Array<{ deviceId: string; label: string | null; createdAt: Date; lastSeenAt: Date }>
> {
  return db
    .selectFrom("userMessageKey")
    .select(["deviceId", "label", "createdAt", "lastSeenAt"])
    .where("userId", "=", userId)
    .orderBy("lastSeenAt", "desc")
    .execute();
}

/**
 * Remove one of the caller's own devices.
 *
 * The envelopes already addressed to it are deliberately left alone: they are
 * unreadable by anyone else anyway, and deleting them would rewrite what the
 * OTHER participant sees in a thread. Removing a device stops future messages
 * reaching it; it does not reach back into the past.
 */
export async function revokeDevice(userId: string, deviceId: string): Promise<boolean> {
  const result = await db
    .deleteFrom("userMessageKey")
    .where("userId", "=", userId)
    .where("deviceId", "=", deviceId)
    .executeTakeFirst();
  return Number(result.numDeletedRows ?? 0) > 0;
}
