import { Kysely, sql } from "kysely";

// Article series — YouTube-playlist-style collections of a writer's own
// posts. A post optionally belongs to ONE series (`post.seriesId`),
// chosen (or created) in the editor at write time. Series are shown on
// the writer profile's Series tab and each has a public page. No FK
// constraints, matching the app-owned tables' convention; a deleted
// series nulls its posts' seriesId in the delete route's transaction.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("series")
    .addColumn("id", "uuid", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("title", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();
  await db.schema.createIndex("series_userId_idx").on("series").column("userId").execute();

  await db.schema.alterTable("post").addColumn("seriesId", "uuid").execute();
  await db.schema.createIndex("post_seriesId_idx").on("post").column("seriesId").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropIndex("post_seriesId_idx").execute();
  await db.schema.alterTable("post").dropColumn("seriesId").execute();
  await db.schema.dropTable("series").execute();
}
