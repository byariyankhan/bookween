import type { Kysely } from "kysely";

// Preserves the pre-migration numeric code (e.g. "100005") when a profile's
// `code` is regenerated to the new name-based scheme, so an already-shared
// `/u/{old-code}` link still resolves — the redirect route falls back to
// this column when `code` itself doesn't match.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("profile")
    .addColumn("legacyCode", "text")
    .execute();

  await db.schema
    .createIndex("profile_legacyCode_idx")
    .on("profile")
    .column("legacyCode")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropIndex("profile_legacyCode_idx").execute();
  await db.schema.alterTable("profile").dropColumn("legacyCode").execute();
}
