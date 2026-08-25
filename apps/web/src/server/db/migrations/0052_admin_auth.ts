import { sql, type Kysely } from "kysely";

// The dashboard's own authentication (founder's call, 2026-08-25): admin
// access is fully decoupled from site user accounts — a separate
// email/password credential store and a separate session table, nothing
// referencing `user`. The old staff-role gate on /admin is replaced by
// this (user.role stays as a data attribute — e.g. staff accounts can't
// be suspended — but no longer grants dashboard access).
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    create table "adminUser" (
      "id" text primary key,
      "email" text not null unique,
      "passwordHash" text not null,
      "createdAt" timestamptz not null default now()
    )
  `.execute(db);

  await sql`
    create table "adminSession" (
      "token" text primary key,
      "adminUserId" text not null,
      "createdAt" timestamptz not null default now(),
      "expiresAt" timestamptz not null
    )
  `.execute(db);
  await sql`create index "adminSession_adminUserId_idx" on "adminSession" ("adminUserId")`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`drop table "adminSession"`.execute(db);
  await sql`drop table "adminUser"`.execute(db);
}
