import { sql, type Kysely } from "kysely";

// The reach-score table (Reach Engine §03/§08): one row per published
// post, recomputed by feed-ranking.ts. Carries its own metadata
// (scoreVersion, computedAt) so a stale or half-finished refresh is
// detectable rather than silently served.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("postScore")
    .addColumn("postId", "uuid", (col) => col.primaryKey())
    .addColumn("score", "double precision", (col) => col.notNull())
    .addColumn("scoreVersion", "integer", (col) => col.notNull())
    .addColumn("computedAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();
  await sql`create index "postScore_score_idx" on "postScore" ("score" desc)`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("postScore").execute();
}
