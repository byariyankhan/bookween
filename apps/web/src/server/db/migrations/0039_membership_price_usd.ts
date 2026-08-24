import { sql, type Kysely } from "kysely";

// USD becomes the canonical currency for membership prices (founder's
// call, 2026-08-24): `membershipPriceBdt` (integer taka) is replaced by
// `membershipPriceUsdCents` (integer US cents). Existing taka prices are
// converted at the current BDT_PER_USD rate (122 — see src/lib/currency.ts)
// rather than dropped; there are no real paying members yet, so this is a
// display-value conversion, not a billing migration. Taka reappears only
// at payment time as a checkout conversion.
const BDT_PER_USD = 122;

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").addColumn("membershipPriceUsdCents", "integer").execute();
  await sql`
    update "profile"
    set "membershipPriceUsdCents" = greatest(100, round("membershipPriceBdt" * 100.0 / ${sql.lit(BDT_PER_USD)}))
    where "membershipPriceBdt" is not null
  `.execute(db);
  await db.schema.alterTable("profile").dropColumn("membershipPriceBdt").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").addColumn("membershipPriceBdt", "integer").execute();
  await sql`
    update "profile"
    set "membershipPriceBdt" = greatest(1, round("membershipPriceUsdCents" * ${sql.lit(BDT_PER_USD)} / 100.0))
    where "membershipPriceUsdCents" is not null
  `.execute(db);
  await db.schema.alterTable("profile").dropColumn("membershipPriceUsdCents").execute();
}
