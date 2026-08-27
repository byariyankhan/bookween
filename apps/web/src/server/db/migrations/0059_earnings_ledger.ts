import { sql, type Kysely } from "kysely";

// The new monetization model (founder's spec + Figma, 2026-08-27) replaces
// the Partner Program outright. The old model gated earnings behind 1,000
// followers and 400,000 qualified views, computed a balance live from a
// per-view rate, and had no record of anything. The new one gates on being a
// Verified Publisher, and every cent is a row.
//
// Safe to drop rather than migrate, verified against production before
// writing this (vps-ops mode monetization-audit, 2026-08-27):
//   monetizationApplication ... 1 row, pending, 0 approved
//   profile.monetizedAt set .... 0
//   membership prices set ...... 0
//   members-only posts ......... 0
//   earnings/payout/withdrawal tables ... none exist
// So there is no monetized writer, no paying reader, and no balance anyone
// could lose. The single pending applicant is a verified writer already and
// gains access automatically under the new gate. A pg_dump is taken by the
// deploy immediately before migrations run, so the row survives in a backup.

export async function up(db: Kysely<unknown>): Promise<void> {
  // ---------------------------------------------------------------------
  // The ledger. Append-only by convention and by the absence of any update
  // path in the app: a mistake is corrected with a compensating row, never
  // by editing history. That is what makes a balance defensible when a
  // writer disputes it.
  // ---------------------------------------------------------------------
  await db.schema
    .createTable("earningsEntry")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    // membership_payment | reward | refund | adjustment. Kept as text with
    // app-enforced values, matching every other status column here.
    .addColumn("kind", "text", (col) => col.notNull())
    // Signed, in US cents. Negative for refunds and downward adjustments —
    // a balance is then a plain SUM with nothing to get wrong.
    .addColumn("amountUsdCents", "integer", (col) => col.notNull())
    // What the writer reads in Recent activity. Written by the server, never
    // free text from a user.
    .addColumn("description", "text", (col) => col.notNull())
    // null = available immediately. A future timestamp is the pending
    // period: it counts toward Pending, not Available, until it passes.
    .addColumn("availableAt", "timestamptz")
    // Who caused it, when a human did. Rewards and adjustments are made by
    // staff; a membership payment has no admin behind it.
    .addColumn("createdByAdminId", "text")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await sql`create index "earningsEntry_user_created" on "earningsEntry" ("userId", "createdAt" desc)`.execute(db);

  // ---------------------------------------------------------------------
  // Memberships. The table exists before any way to charge for one, which
  // is deliberate: the writer-facing screens (price, members list, stats)
  // are real now and simply have nothing to list, and when a payment
  // provider is chosen only the charging half has to be added.
  // ---------------------------------------------------------------------
  await db.schema
    .createTable("membership")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("readerId", "text", (col) => col.notNull())
    .addColumn("writerId", "text", (col) => col.notNull())
    // Captured per membership, not read from the writer's current price:
    // changing the price must never rewrite what an existing member pays.
    .addColumn("priceUsdCents", "integer", (col) => col.notNull())
    // active | canceled
    .addColumn("status", "text", (col) => col.notNull().defaultTo("active"))
    .addColumn("startedAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("currentPeriodEnd", "timestamptz")
    .addColumn("canceledAt", "timestamptz")
    .execute();

  // One active membership per reader per writer. Partial, so a canceled one
  // does not block resubscribing later — the same shape the pending-only
  // index on applications used.
  await sql`
    create unique index "membership_one_active_per_pair"
    on "membership" ("readerId", "writerId")
    where status = 'active'
  `.execute(db);
  await sql`create index "membership_writer" on "membership" ("writerId", "status")`.execute(db);

  // ---------------------------------------------------------------------
  // Where a payout goes. Deliberately provider-neutral: no provider has been
  // chosen, and inventing columns for one we may not use is how a schema
  // ends up carrying a vendor's vocabulary forever. Kind, a label the writer
  // recognises, and the last few digits for confirmation — nothing that
  // could move money on its own.
  // ---------------------------------------------------------------------
  await db.schema
    .createTable("payoutAccount")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    // bank | mobile
    .addColumn("kind", "text", (col) => col.notNull())
    .addColumn("label", "text", (col) => col.notNull())
    .addColumn("last4", "text")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();
  await sql`create index "payoutAccount_user" on "payoutAccount" ("userId")`.execute(db);

  // ---------------------------------------------------------------------
  // Withdrawals. A request reserves its amount the moment it is made, so the
  // same balance cannot be requested twice while staff are still looking at
  // the first one. Rejection and failure release it again.
  // ---------------------------------------------------------------------
  await db.schema
    .createTable("withdrawalRequest")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("amountUsdCents", "integer", (col) => col.notNull())
    // requested | approved | paid | rejected | failed
    .addColumn("status", "text", (col) => col.notNull().defaultTo("requested"))
    .addColumn("payoutAccountId", "text")
    .addColumn("requestedAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("reviewedAt", "timestamptz")
    .addColumn("reviewerId", "text")
    .addColumn("decisionReason", "text")
    .addColumn("paidAt", "timestamptz")
    .execute();
  await sql`create index "withdrawalRequest_user" on "withdrawalRequest" ("userId", "requestedAt" desc)`.execute(db);
  await sql`create index "withdrawalRequest_open" on "withdrawalRequest" ("status", "requestedAt")`.execute(db);

  // The one-time introduction screen, and the Rewards opt-in. Both are
  // "when did this happen" rather than booleans, because the answer to
  // "since when" is always the more useful one later.
  await db.schema.alterTable("profile").addColumn("monetizationIntroSeenAt", "timestamptz").execute();
  await db.schema.alterTable("profile").addColumn("rewardsJoinedAt", "timestamptz").execute();

  // ---------------------------------------------------------------------
  // The Partner Program, removed. See the audit at the top of this file for
  // why this is a drop and not a data migration.
  // ---------------------------------------------------------------------
  await db.schema.alterTable("profile").dropColumn("monetizedAt").execute();
  await db.schema.dropTable("monetizationApplication").execute();
}

// Restores the SHAPE of the old schema, not its rows — and drops the new
// tables, so any ledger written since this ran is lost with them. If you are
// reading this in an emergency: the deploy that applied 0059 took a
// pre-migration pg_dump, and restoring that dump is what brings data back.
// Running down() alone leaves you with empty legacy tables.
export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("monetizationApplication")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("status", "text", (col) => col.notNull().defaultTo("pending"))
    .addColumn("reviewerId", "text")
    .addColumn("reviewedAt", "timestamptz")
    .addColumn("decisionReason", "text")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();
  await sql`
    create unique index "monetizationApplication_one_pending_per_user"
    on "monetizationApplication" ("userId")
    where status = 'pending'
  `.execute(db);
  await db.schema.alterTable("profile").addColumn("monetizedAt", "timestamptz").execute();

  await db.schema.alterTable("profile").dropColumn("rewardsJoinedAt").execute();
  await db.schema.alterTable("profile").dropColumn("monetizationIntroSeenAt").execute();
  await db.schema.dropTable("withdrawalRequest").execute();
  await db.schema.dropTable("payoutAccount").execute();
  await db.schema.dropTable("membership").execute();
  await db.schema.dropTable("earningsEntry").execute();
}
