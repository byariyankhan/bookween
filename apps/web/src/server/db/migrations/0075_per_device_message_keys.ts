import { sql, type Kysely } from "kysely";

// One person, several devices.
//
// 0074 gave every PERSON one message key, and said so in its own comment: a
// second device generated its own pair and replaced the row. That was the
// founder's deliberate trade-off while a browser was the only client, and one
// person realistically used one browser.
//
// It stops being the right trade the day the Android app ships. A reader with
// a phone and a laptop is then the normal case, not the exception, and the
// behaviour they get is silent and one-directional: whichever device most
// recently opened a thread owns the row, and the other simply stops being able
// to read anything encrypted afterwards. No error, no banner — the next
// message renders as "can't be opened on this device".
//
// So the key gains a device dimension, and a message gains one envelope per
// device that may read it.
//
// WHY AN ENVELOPE RATHER THAN A CIPHERTEXT PER DEVICE. ECDH(A, B) is a key
// only A and B can compute, so a message readable by three devices genuinely
// needs three encryptions of SOMETHING. Encrypting the body three times would
// store a long message three times over and grow with the number of devices.
// Instead the body is encrypted once under a random per-message content key,
// and only that key — thirty-two bytes, whatever the message length — is
// wrapped per device. `message.text` keeps its meaning and its single copy;
// each extra device costs one small row here.
//
// WHAT DOES NOT CHANGE. Messages written before this migration have no
// senderDeviceId and no envelopes, and they still decrypt exactly as they did:
// through the user-level key pair, which is why the legacy rows are kept
// rather than dropped. They cannot be converted — nobody but the two devices
// involved could ever read them, so the server cannot re-wrap what it cannot
// open. That is the same reason pre-0074 plaintext was left alone.
export async function up(db: Kysely<unknown>): Promise<void> {
  // --- userMessageKey gains a device -------------------------------------
  //
  // Existing rows become the device called 'legacy'. The browser that owns the
  // matching private key adopts that id on its next load, so its row is
  // UPDATED rather than duplicated and its old messages keep working. A fresh
  // install mints a random id instead and is per-device from the start.
  await db.schema
    .alterTable("userMessageKey")
    .addColumn("deviceId", "text", (col) => col.notNull().defaultTo("legacy"))
    .execute();

  // A label the reader recognises on the device screen ("Pixel 7", "Chrome on
  // Windows"). Nullable and never invented: a device that has not told us gets
  // no name rather than a made-up one.
  await db.schema.alterTable("userMessageKey").addColumn("label", "text").execute();

  // What the device screen shows as "last active", and what a future cap on
  // the number of devices would retire by.
  await db.schema
    .alterTable("userMessageKey")
    .addColumn("lastSeenAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // The primary key moves from (userId) to (userId, deviceId). Named
  // explicitly rather than left to the default, because the default name is
  // what `down` has to drop.
  await sql`alter table "userMessageKey" drop constraint "userMessageKey_pkey"`.execute(db);
  await sql`alter table "userMessageKey" add constraint "userMessageKey_pkey" primary key ("userId", "deviceId")`.execute(
    db,
  );

  // Every read of a person's keys asks for all of them at once — a sender
  // needs the whole set to wrap for, and the conversation list needs both
  // participants' sets in one round trip.
  await sql`create index "userMessageKey_user" on "userMessageKey" ("userId")`.execute(db);

  // --- a message records which device sealed it --------------------------
  //
  // Nullable, and null means "before this scheme". A reader uses it to decide
  // which public key to derive against: the sender's device when reading
  // someone else's message, and the addressed device when re-reading its own.
  await db.schema.alterTable("message").addColumn("senderDeviceId", "text").execute();

  // --- one wrapped content key per device that may read the message ------
  await db.schema
    .createTable("messageEnvelope")
    // text, not uuid: message.id is text, and a uuid column here fails at the
    // foreign key with "incompatible types". Caught by running this against a
    // throwaway database rather than by reading it.
    .addColumn("messageId", "text", (col) =>
      col.notNull().references("message.id").onDelete("cascade"),
    )
    // The device this envelope is for. Not a foreign key to userMessageKey on
    // purpose: revoking a device must not delete the envelopes already sent to
    // it, or a reader who removes a device would silently rewrite history for
    // everyone else in the thread.
    //
    // A device gets rows only for messages sent after it was authorized, and
    // that is the design rather than a consequence to be worked around: an
    // authorized device reads forward from that moment, so authorizing one —
    // or losing one to somebody else — never opens a conversation's past.
    .addColumn("deviceId", "text", (col) => col.notNull())
    // The content key, encrypted to the pair (sender device, this device).
    .addColumn("wrappedKey", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("messageEnvelope_pkey", ["messageId", "deviceId"])
    .execute();

  // The read path asks "the envelopes for these messages, for my device".
  await sql`create index "messageEnvelope_device" on "messageEnvelope" ("deviceId", "messageId")`.execute(
    db,
  );
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("messageEnvelope").execute();
  await db.schema.alterTable("message").dropColumn("senderDeviceId").execute();

  await sql`drop index if exists "userMessageKey_user"`.execute(db);
  await sql`alter table "userMessageKey" drop constraint "userMessageKey_pkey"`.execute(db);
  // Going back to one key per person means keeping ONE row per user. Which one
  // is a real choice, not a detail: the most recently seen device is the one
  // whose private key is most likely still in a browser somebody uses.
  await sql`
    delete from "userMessageKey" a
    using "userMessageKey" b
    where a."userId" = b."userId"
      and (a."lastSeenAt", a."deviceId") < (b."lastSeenAt", b."deviceId")
  `.execute(db);
  await sql`alter table "userMessageKey" add constraint "userMessageKey_pkey" primary key ("userId")`.execute(
    db,
  );

  await db.schema.alterTable("userMessageKey").dropColumn("lastSeenAt").execute();
  await db.schema.alterTable("userMessageKey").dropColumn("label").execute();
  await db.schema.alterTable("userMessageKey").dropColumn("deviceId").execute();
}
