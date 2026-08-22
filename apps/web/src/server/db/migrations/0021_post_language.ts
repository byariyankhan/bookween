import type { Kysely } from "kysely";

// New required-at-publish field, same shape as categoryTags — a fixed
// small set the writer picks from (LanguageField), stored as the plain
// label ("English"/"Bengali"), not a code. Nullable at the column level
// since a draft can exist before it's chosen; enforced at publish time in
// api/articles/[id]/publish/route.ts, same as title and category.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").addColumn("language", "text").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").dropColumn("language").execute();
}
