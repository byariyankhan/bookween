import { sql, type Kysely } from "kysely";

// Branch and country are REQUIRED for a bank transfer (founder's rule,
// 2026-09-02) — 0071's free-text "extra" was the wrong shape for that.
// Two named columns replace it: `branch` (the branch name as the bank
// prints it) and `country` (ISO 3166-1 alpha-2, same convention as
// profile.countryCode). Whatever a row had in `extra` moves to `branch`
// so nothing typed is lost; the column then goes.

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("payoutAccount").addColumn("branch", "text").execute();
  await db.schema.alterTable("payoutAccount").addColumn("country", "text").execute();
  await sql`update "payoutAccount" set "branch" = "extra"`.execute(db);
  await db.schema.alterTable("payoutAccount").dropColumn("extra").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("payoutAccount").addColumn("extra", "text").execute();
  await sql`update "payoutAccount" set "extra" = "branch"`.execute(db);
  await db.schema.alterTable("payoutAccount").dropColumn("country").execute();
  await db.schema.alterTable("payoutAccount").dropColumn("branch").execute();
}
