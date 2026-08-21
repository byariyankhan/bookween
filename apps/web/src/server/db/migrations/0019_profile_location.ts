import type { Kysely } from "kysely";

// Closes a real gap, not a cosmetic one: the profile page has been showing
// a literal hardcoded "Dhaka, Bangladesh" for every single user (a frontend
// placeholder Codex flagged in DESIGN_HANDOFF.md as "a frontend fallback
// because the real profile schema has no location field") — nullable, since
// most users won't have set one yet and there's nothing sane to default it to.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").addColumn("location", "text").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").dropColumn("location").execute();
}
