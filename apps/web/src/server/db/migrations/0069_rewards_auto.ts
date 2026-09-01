import type { Kysely } from "kysely";

// Bookween Rewards has no opt-in (founder's rule, 2026-09-01): every
// Verified Publisher is enrolled automatically — verification WAS the
// application, and a separate join step was a second door to the same
// room. The join flow is deleted with this migration, and the column goes
// with it rather than lingering as dead schema.
//
// Safe to drop, verified against production first (the admin panel read
// "0 joined" on 2026-09-01): no row ever had rewardsJoinedAt set, so no
// information exists to lose.

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").dropColumn("rewardsJoinedAt").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  // Restores the column's shape, not the (never-existing) data.
  await db.schema.alterTable("profile").addColumn("rewardsJoinedAt", "timestamptz").execute();
}
