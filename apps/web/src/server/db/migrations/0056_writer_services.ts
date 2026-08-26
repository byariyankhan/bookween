import { Kysely, sql } from "kysely";

// Writer service/portfolio/book items shown on the writer profile's
// third tab (labeled Books/Portfolio/Services by the writer's verified
// category). Each row is a curated outbound card: cover image, title,
// and an external link the visitor opens in a new tab. No FK constraints,
// matching the app-owned tables' existing convention.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("writerService")
    .addColumn("id", "uuid", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("title", "text", (col) => col.notNull())
    .addColumn("url", "text", (col) => col.notNull())
    .addColumn("coverImageUrl", "text")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("writerService_userId_idx")
    .on("writerService")
    .column("userId")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("writerService").execute();
}
