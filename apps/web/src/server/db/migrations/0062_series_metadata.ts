import { Kysely, sql } from "kysely";

// Section 06's series screens (Figma 663:2, 663:24, 663:46, 663:66,
// 663:87) ask a series to be more than a title:
//
//   description   — 06.16/06.17 draw a description field under the title.
//   visibility    — both draw a Public/Private row. Private means the
//                   series is the writer's own shelf: hidden from their
//                   profile's Series tab, absent from the sitemap, and
//                   404 for anyone who is not its owner. The ARTICLES in
//                   it stay exactly as published as they were — a series
//                   is a collection, not a gate.
//   updatedAt     — 06.14 prints "Last updated" per series.
//
// post.seriesPosition is 06.18's reading order. It is nullable on
// purpose: every existing series has no explicit order, and the query
// falls back to publish order (nulls last) for those, so nothing changes
// until a writer actually saves an order.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("series").addColumn("description", "text").execute();
  await db.schema
    .alterTable("series")
    .addColumn("visibility", "text", (col) => col.notNull().defaultTo("public"))
    .execute();
  await db.schema
    .alterTable("series")
    .addColumn("updatedAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema.alterTable("post").addColumn("seriesPosition", "integer").execute();

  await sql`comment on column "series"."visibility" is 'public | private — private hides the series itself, never its articles'`.execute(
    db,
  );
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").dropColumn("seriesPosition").execute();
  await db.schema.alterTable("series").dropColumn("updatedAt").execute();
  await db.schema.alterTable("series").dropColumn("visibility").execute();
  await db.schema.alterTable("series").dropColumn("description").execute();
}
