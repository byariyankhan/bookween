import type { Kysely } from "kysely";

// A long-form "about" text for the profile, separate from the short `bio`
// (500 chars, shown in the profile header): this backs the writer
// profile's About tab, where a writer can present themselves in detail.
// Editable via Settings, capped at 3000 chars in the API.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").addColumn("about", "text").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").dropColumn("about").execute();
}
