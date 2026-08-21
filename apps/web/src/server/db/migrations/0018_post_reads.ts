import { sql, type Kysely } from "kysely";

// Distinct from `postView` (0014) on purpose: that table de-dupes an
// anonymous, localStorage-generated `visitorId` for the public view
// counter — it isn't tied to a real account and isn't reliable across
// devices/browsers. This table records that a specific *signed-in user*
// has read a specific post, which is what "unread posts" in the
// followed-writers sidebar actually needs. Written by the same
// `POST /api/articles/[id]/view` call `ViewTracker` already fires, gated on
// a real session existing.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("postRead")
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("postRead_pk", ["postId", "userId"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("postRead").execute();
}
