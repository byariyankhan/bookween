import { sql, type Kysely } from "kysely";

// Real 1:1 direct messages for Codex's MessagesSystem (see AI_HANDOFF.md).
// No group-chat concept — `conversationParticipant` supports more than two
// rows per conversation at the schema level, but every code path that
// creates one (POST /api/conversations) only ever inserts exactly two.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("conversation")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("conversationParticipant")
    .addColumn("conversationId", "text", (col) => col.notNull())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("lastReadAt", "timestamptz")
    .addPrimaryKeyConstraint("conversationParticipant_pk", ["conversationId", "userId"])
    .execute();

  await db.schema
    .createIndex("conversationParticipant_userId_idx")
    .on("conversationParticipant")
    .column("userId")
    .execute();

  await db.schema
    .createTable("message")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("conversationId", "text", (col) => col.notNull())
    .addColumn("senderId", "text", (col) => col.notNull())
    .addColumn("body", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("message_conversationId_idx")
    .on("message")
    .column("conversationId")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("message").execute();
  await db.schema.dropTable("conversationParticipant").execute();
  await db.schema.dropTable("conversation").execute();
}
