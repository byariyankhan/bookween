import { sql } from "kysely";
import type { Kysely } from "kysely";

// Message requests: a conversation started by someone who is neither your
// friend nor someone you follow arrives as a request — your participant
// row's `acceptedAt` stays null until you accept (explicitly, or by
// replying). Every pre-existing conversation is backfilled as accepted;
// this only changes how *new* first contacts behave.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("conversationParticipant")
    .addColumn("acceptedAt", "timestamptz")
    .execute();
  await sql`update "conversationParticipant" set "acceptedAt" = now()`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("conversationParticipant").dropColumn("acceptedAt").execute();
}
