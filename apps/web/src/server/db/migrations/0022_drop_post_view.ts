import { sql, type Kysely } from "kysely";

// The per-anonymous-visitor view de-dupe this table existed for (0014) was
// deliberately removed — every view now counts, including repeats and the
// author's own reads (see api/articles/[id]/view/route.ts) — so nothing
// writes to or reads this table anymore. Dropped rather than left as dead
// weight, matching this project's own convention of not keeping unused
// tables "just in case."
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("postView").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("postView")
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("visitorId", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("postView_pk", ["postId", "visitorId"])
    .execute();
}
