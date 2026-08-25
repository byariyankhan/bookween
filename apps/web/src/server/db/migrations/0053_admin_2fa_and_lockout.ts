import { sql, type Kysely } from "kysely";

// Mandatory TOTP + brute-force lockout for the dashboard (founder's call,
// 2026-08-25, following the security review): the 0052 credential store was
// password-only and its login endpoint had no attempt limit at all, so the
// publicly-reachable /admin/login could be sprayed indefinitely. This adds
// the second factor, single-use recovery codes, a durable attempt log the
// lockout reads, and the short-lived pending-enrollment rows.
//
// `totpSecret` is NULLABLE on purpose even though setup now always enrolls:
// an admin claimed between the 0052 and 0053 deploys would exist without a
// secret, and a NOT NULL add would fail the migration outright. Null means
// "not enrolled yet" and src/server/admin-auth.ts refuses to issue a full
// session for such an account — it routes to enrollment instead.
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`alter table "adminUser" add column "totpSecret" text`.execute(db);
  // Highest TOTP step already spent, so a code can't be replayed inside its
  // own 30s window (or the +/-1 step skew allowance) by anyone who shoulder-
  // surfed or intercepted it.
  await sql`alter table "adminUser" add column "totpLastStep" bigint`.execute(db);

  // Single-use break-glass codes, shown once at enrollment. Stored as a
  // SHA-256 hash, not scrypt: these are server-generated high-entropy
  // strings, so the slow-KDF rationale (protecting low-entropy human
  // passwords from offline cracking) doesn't apply, and a plain digest lets
  // the lookup be a single indexed query instead of scanning every row.
  await sql`
    create table "adminRecoveryCode" (
      "id" text primary key,
      "adminUserId" text not null,
      "codeHash" text not null,
      "usedAt" timestamptz,
      "createdAt" timestamptz not null default now()
    )
  `.execute(db);
  await sql`create index "adminRecoveryCode_hash_idx" on "adminRecoveryCode" ("codeHash")`.execute(db);

  // Every failed login, kept long enough for the rolling lockout window.
  // Recorded against the SUBMITTED email whether or not that account exists,
  // so a lockout response can never be used to probe which emails are real.
  await sql`
    create table "adminLoginAttempt" (
      "id" text primary key,
      "email" text not null,
      "ip" text,
      "createdAt" timestamptz not null default now()
    )
  `.execute(db);
  await sql`create index "adminLoginAttempt_email_idx" on "adminLoginAttempt" ("email", "createdAt")`.execute(db);
  await sql`create index "adminLoginAttempt_ip_idx" on "adminLoginAttempt" ("ip", "createdAt")`.execute(db);

  // Pending enrollment: the TOTP secret is generated and shown BEFORE the
  // admin row is written (or, for an un-enrolled admin, before the secret is
  // attached), so abandoning the QR screen leaves no half-configured account
  // that can neither log in nor re-run setup. `adminUserId` null = first-run
  // claim; set = an existing admin enrolling.
  await sql`
    create table "adminSetup" (
      "token" text primary key,
      "adminUserId" text,
      "email" text not null,
      "passwordHash" text not null,
      "totpSecret" text not null,
      "createdAt" timestamptz not null default now(),
      "expiresAt" timestamptz not null
    )
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`drop table "adminSetup"`.execute(db);
  await sql`drop table "adminLoginAttempt"`.execute(db);
  await sql`drop table "adminRecoveryCode"`.execute(db);
  await sql`alter table "adminUser" drop column "totpLastStep"`.execute(db);
  await sql`alter table "adminUser" drop column "totpSecret"`.execute(db);
}
