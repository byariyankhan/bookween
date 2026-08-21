import type { Kysely } from "kysely";

// `legacyCode` (0015_profile_legacy_code.ts) existed only to keep an old
// `/u/{code}` link resolving after a profile's `code` was regenerated. The
// site has no real users yet, so there's nothing an old link needs to keep
// working for — the `/u/` redirect route is being deleted outright rather
// than kept around for a case that can't happen yet, and this column goes
// with it.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropIndex("profile_legacyCode_idx").execute();
  await db.schema.alterTable("profile").dropColumn("legacyCode").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").addColumn("legacyCode", "text").execute();
  await db.schema.createIndex("profile_legacyCode_idx").on("profile").column("legacyCode").execute();
}
