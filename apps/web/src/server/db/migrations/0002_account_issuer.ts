import { sql, type Kysely } from "kysely";

// Better-Auth 1.7's account schema added an `issuer` field (the OAuth/credential
// provider host) with a unique (issuer, accountId) index, replacing the older
// (providerId, accountId) shape that 0000_auth_schema.ts was generated against.
// Introspected via `getAuthTables()` from `better-auth/db` — see
// src/server/db/introspect-auth-schema.ts.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("account")
    .addColumn("issuer", "text")
    .execute();

  // Backfill any existing rows (none expected pre-launch) before enforcing NOT NULL.
  await sql`update "account" set "issuer" = "providerId" where "issuer" is null`.execute(
    db,
  );

  await db.schema
    .alterTable("account")
    .alterColumn("issuer", (col) => col.setNotNull())
    .execute();

  await db.schema
    .createIndex("account_issuer_accountId_idx")
    .on("account")
    .columns(["issuer", "accountId"])
    .unique()
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropIndex("account_issuer_accountId_idx").execute();
  await db.schema.alterTable("account").dropColumn("issuer").execute();
}
