import type { Kysely } from "kysely";

// Payout accounts grow the details staff actually transfer to (founder's
// rule, 2026-09-02): the writer submits their bank or mobile-banking
// account, and the Payouts screen shows it beside the withdrawal request
// so staff can send the money manually. This deliberately supersedes
// 0059's "nothing that could move money on its own" stance — a manual
// payout NEEDS the full account number, and the founder chose that
// trade-off knowingly. The details are admin-eyes-only: the writer-facing
// API keeps returning label + last4, never the stored number.

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("payoutAccount").addColumn("holderName", "text").execute();
  await db.schema.alterTable("payoutAccount").addColumn("accountNumber", "text").execute();
  // Branch, routing, reference — whatever the transfer needs beyond the
  // number. Free text on purpose: bank rails differ too much for columns.
  await db.schema.alterTable("payoutAccount").addColumn("extra", "text").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("payoutAccount").dropColumn("extra").execute();
  await db.schema.alterTable("payoutAccount").dropColumn("accountNumber").execute();
  await db.schema.alterTable("payoutAccount").dropColumn("holderName").execute();
}
