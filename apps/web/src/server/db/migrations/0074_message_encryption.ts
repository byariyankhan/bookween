import { sql, type Kysely } from "kysely";

// End-to-end encryption for direct messages (lib/message-crypto.ts).
//
// Two additions, and deliberately nothing else:
//
// `userMessageKey` holds the PUBLIC half of each browser's identity key.
// The private half never leaves the device that made it and is not
// exportable, so there is no column for it here and there never should be —
// a server that could store one could decrypt everything, which is the
// thing this exists to prevent.
//
// `message.encrypted` marks which rows are ciphertext. Existing messages
// stay plaintext and stay readable: nobody's key existed when they were
// written, so they cannot be converted, and pretending otherwise by
// flipping a flag would make the app try to decrypt text that is not
// encrypted. The flag is the honest record of which is which, and the UI
// reads it to say so.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("userMessageKey")
    // One key per user, not per device. A second device generates its own
    // pair and REPLACES this row, which is what makes the trade-off in
    // message-crypto.ts visible: the old device's messages stay readable
    // on that device, and the new one starts fresh.
    .addColumn("userId", "text", (col) => col.primaryKey())
    // The public point as JWK: kty, crv, x, y. Not the browser's key_ops or
    // ext, which describe one device's willingness to use it and mean
    // nothing to anyone else.
    .addColumn("publicKeyJwk", "jsonb", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updatedAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .alterTable("message")
    .addColumn("encrypted", "boolean", (col) => col.notNull().defaultTo(false))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("message").dropColumn("encrypted").execute();
  await db.schema.dropTable("userMessageKey").execute();
}
