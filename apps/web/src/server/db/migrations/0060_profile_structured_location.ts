import { Kysely, sql } from "kysely";

// Location becomes two ISO 3166 codes instead of a typed string.
//
// It has to be structured because the founder's reason for asking is
// content suggestion: "readers near Dhaka" is a query you can run against
// `countryCode = 'BD' and regionCode = 'C'` and cannot run against a free
// text column that holds "Dhaka", "dhaka, bd", "ঢাকা" and "Dhaka Division"
// for the same place.
//
// `location` is NOT dropped. It holds whatever people typed before today,
// and there is no rule that turns those strings into codes without
// guessing. Nothing writes to it any more; it is the display fallback for a
// profile that has no codes yet, and can be dropped once none do.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("profile")
    .addColumn("countryCode", "varchar(2)")
    .addColumn("regionCode", "text")
    .execute();

  // Reading "everyone in this country" is the whole point of storing it.
  await sql`create index "profile_country_region_idx" on "profile" ("countryCode", "regionCode")`.execute(
    db,
  );
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`drop index if exists "profile_country_region_idx"`.execute(db);
  await db.schema.alterTable("profile").dropColumn("regionCode").dropColumn("countryCode").execute();
}
