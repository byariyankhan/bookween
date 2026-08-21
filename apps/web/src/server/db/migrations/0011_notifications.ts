import { sql, type Kysely } from "kysely";

// Follow / comment / reply / like notifications for Codex's NotificationsSystem
// (see AI_HANDOFF.md). `commentBody` is denormalized (copied at creation time,
// not joined from `comment`) so a notification's preview text survives the
// source comment later being edited or deleted — it's a point-in-time record
// of what happened, not a live reference.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("notification")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("recipientId", "text", (col) => col.notNull())
    .addColumn("actorId", "text", (col) => col.notNull())
    .addColumn("type", "text", (col) => col.notNull())
    .addColumn("postId", "uuid")
    .addColumn("commentBody", "text")
    .addColumn("isRead", "boolean", (col) => col.notNull().defaultTo(false))
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("notification_recipientId_idx")
    .on("notification")
    .column("recipientId")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("notification").execute();
}
