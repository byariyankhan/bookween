import { Kysely } from "kysely";

// 07.04 Conversation Actions draws a "Mute notifications" row. Muting is
// per-participant, not per-conversation: one side silencing a thread must
// not silence it for the other person.
//
// Nullable timestamptz rather than a boolean, so the row also records
// WHEN it was muted — the same shape `lastReadAt` and `acceptedAt`
// already use on this table (0036).
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("conversationParticipant")
    .addColumn("mutedAt", "timestamptz")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("conversationParticipant").dropColumn("mutedAt").execute();
}
