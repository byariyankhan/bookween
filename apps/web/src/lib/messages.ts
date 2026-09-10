// One message in a thread, as the API returns it.
//
// This type used to live in `lib/fixtures/messages.ts` beside a hardcoded
// "Sarah Ahmed" conversation. Messaging has been real for a long time and
// nothing imported that fixture any more — it was deleted with this move,
// so there is no longer a set of invented names one wrong import away
// from a real screen.
export type ChatMessage = {
  id: string;
  from: "me" | "them";
  /**
   * The plain text, or — when `encrypted` — the ciphertext exactly as
   * stored. The server cannot tell which by looking; only the flag says.
   */
  text: string;
  /**
   * The DEVICE that sealed this message (0075), or null for a message written
   * before per-device keys — those decrypt through the old user-level pair.
   *
   * A reader needs it to know which public key to derive against: the sender's
   * device when reading someone else's message, and the device its envelope
   * was addressed to when re-reading its own.
   */
  senderDeviceId?: string | null;
  /**
   * The per-message content key, wrapped for the device that asked (0075).
   *
   * Null when this device was not addressed. Two causes, neither a fault: the
   * device was authorized after the message was sent — a device reads FORWARD
   * from its authorization and never backward, which is the point of the scheme
   * rather than a shortfall in it — or it has been revoked. Both are states the
   * thread draws ("can't be opened on this device"), never an error to retry.
   */
  wrappedKey?: string | null;
  /**
   * End-to-end encrypted (0074). False for every message written before
   * encryption existed, which stay readable and are marked as such in the
   * thread rather than quietly presented as protected.
   */
  encrypted?: boolean;
  // ISO string. 07.02 prints a time under every bubble; before this the
  // column was selected only to ORDER BY and never returned, so the UI
  // rendered a hardcoded "10:32 AM" under every single message.
  createdAt: string;
};

/**
 * Which of MY messages carries the "Seen" mark — the newest one the other
 * person's read mark covers, and only that one. A tick under every bubble
 * is noise; the last one says the same thing.
 *
 * Returns null when they have read nothing at all, or nothing of mine since
 * they last read: no mark is the honest answer, never a guessed one.
 *
 * Timestamps are compared as instants, not as strings — the read mark comes
 * from a different write than the messages and the two are not formatted
 * alike. An unparseable mark needs no guard of its own: every comparison
 * against NaN is false, so it falls through to null like any other time
 * nothing was read before.
 */
export function lastSeenMessageId(
  messages: readonly ChatMessage[],
  otherLastReadAt: string | null,
): string | null {
  if (!otherLastReadAt) return null;
  const readAt = new Date(otherLastReadAt).getTime();
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.from !== "me") continue;
    if (new Date(message.createdAt).getTime() <= readAt) return message.id;
    // Newer than the read mark: unseen. Keep looking further back.
  }
  return null;
}

// The bubble timestamp under each message (07.02: "10:23 AM").
export function formatMessageTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

// The divider above the first message of each day, so a long thread does
// not read as one endless afternoon.
export function formatMessageDay(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (sameDay(date, today)) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Was this message sealed before the reading device was authorized?
 *
 * Encrypted, sealed by a known device, and no envelope addressed to us. That
 * is Bookween's forward-only rule doing its job — not a fault, and not the
 * same thing as an envelope that will not open (a device that lost its own
 * key). The thread says so in a notice, and the bubble in its own words; both
 * ask this, so it is one question asked in one place.
 */
export function sentBeforeThisDeviceWasAuthorized(message: ChatMessage): boolean {
  return Boolean(message.encrypted && message.senderDeviceId && !message.wrappedKey);
}

/**
 * The envelope a sending device wrapped for ITSELF, if it sent one.
 *
 * The exact complement of the question above, and here for that reason: the
 * send reply is the one row a client renders without having fetched it, so
 * whatever it withholds becomes a bubble that answers "yes" to
 * `sentBeforeThisDeviceWasAuthorized` one second after the message was
 * typed. That is what the Android thread drew.
 *
 * Null is still a real answer — a client that wrapped nothing for itself
 * genuinely cannot open its own message back, and saying so is better than
 * implying it can.
 */
export function ownEnvelopeKey(
  senderDeviceId: string | null,
  envelopes: ReadonlyArray<{ deviceId: string; wrappedKey: string }>,
): string | null {
  if (!senderDeviceId) return null;
  return envelopes.find((envelope) => envelope.deviceId === senderDeviceId)?.wrappedKey ?? null;
}
