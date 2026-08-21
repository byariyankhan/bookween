import { sql, type Kysely } from "kysely";

// Adds the fields the new /write editor needs (see AI_HANDOFF.md) — subtitle,
// category tags, keywords, and a cover image URL. categoryTags/keywords are
// plain Postgres text[] (small, unordered label lists — a jsonb array would
// work too, but text[] is the more direct fit and pg's driver already returns
// it as a real string[] with no extra parsing).
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").addColumn("subtitle", "text").execute();

  await db.schema
    .alterTable("post")
    .addColumn("categoryTags", sql`text[]`, (col) => col.notNull().defaultTo(sql`'{}'`))
    .execute();

  await db.schema
    .alterTable("post")
    .addColumn("keywords", sql`text[]`, (col) => col.notNull().defaultTo(sql`'{}'`))
    .execute();

  await db.schema.alterTable("post").addColumn("coverImageUrl", "text").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").dropColumn("coverImageUrl").execute();
  await db.schema.alterTable("post").dropColumn("keywords").execute();
  await db.schema.alterTable("post").dropColumn("categoryTags").execute();
  await db.schema.alterTable("post").dropColumn("subtitle").execute();
}
