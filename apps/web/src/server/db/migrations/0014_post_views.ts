import { sql, type Kysely } from "kysely";

// Exists purely to make "has this visitor already been counted for this
// post" atomic and race-safe (`ON CONFLICT DO NOTHING` on the composite PK)
// — `post.viewCount` stays the fast, denormalized number every list/card
// query actually reads, this table is never queried for display.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("postView")
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("visitorId", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("postView_pk", ["postId", "visitorId"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("postView").execute();
}
