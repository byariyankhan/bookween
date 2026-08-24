import type { Kysely } from "kysely";

// The writer's own membership offering (membership-settings-popup mobile
// frame): a monthly price in taka, or null = "No Membership" — the
// membership card doesn't render on their profile for readers at all.
// Setting it is gated to verified writers in the API.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").addColumn("membershipPriceBdt", "integer").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").dropColumn("membershipPriceBdt").execute();
}
