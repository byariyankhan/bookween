import type { Kysely } from "kysely";

// Optional plain-text attribution for a post cover. It stays nullable because
// writers can upload original work or save a draft before deciding its credit.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").addColumn("coverImageCredit", "text").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").dropColumn("coverImageCredit").execute();
}
