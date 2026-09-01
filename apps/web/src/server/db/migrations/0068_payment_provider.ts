import { sql, type Kysely } from "kysely";

// The charging half that 0059 deliberately left out. That migration built
// memberships, the ledger, payout accounts and withdrawals with no provider
// vocabulary at all; this one adds exactly the two columns a provider needs
// and an inbox for its webhooks — still provider-neutral in shape, so the
// same columns serve Paddle today and a Bangladeshi rail later.

export async function up(db: Kysely<unknown>): Promise<void> {
  // Which provider bills this membership, and its identifier there (for
  // Paddle, the subscription id). Both null for a membership that predates
  // billing — none exist in production, verified in 0059's audit — and for
  // any future comped/manual membership.
  await db.schema.alterTable("membership").addColumn("provider", "text").execute();
  await db.schema.alterTable("membership").addColumn("providerRef", "text").execute();
  await sql`create index "membership_provider_ref" on "membership" ("providerRef") where "providerRef" is not null`.execute(
    db,
  );

  // ---------------------------------------------------------------------
  // Webhook inbox. One row per provider event, keyed by the PROVIDER's
  // event id, which is what makes processing idempotent: a redelivered
  // event finds its row already there. `processedAt` is the real marker —
  // a row that exists but has no processedAt is an event that arrived and
  // then failed, and a retry is allowed to run it again.
  // ---------------------------------------------------------------------
  await db.schema
    .createTable("paymentEvent")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("provider", "text", (col) => col.notNull())
    .addColumn("type", "text", (col) => col.notNull())
    // The verbatim event body, for audit and for replaying a fix by hand.
    // Text rather than jsonb: nothing queries inside it, and text cannot
    // fail to store whatever the provider sent.
    .addColumn("payloadJson", "text", (col) => col.notNull())
    .addColumn("receivedAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("processedAt", "timestamptz")
    .addColumn("error", "text")
    .execute();
  await sql`create index "paymentEvent_received" on "paymentEvent" ("receivedAt" desc)`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("paymentEvent").execute();
  await sql`drop index if exists "membership_provider_ref"`.execute(db);
  await db.schema.alterTable("membership").dropColumn("providerRef").execute();
  await db.schema.alterTable("membership").dropColumn("provider").execute();
}
