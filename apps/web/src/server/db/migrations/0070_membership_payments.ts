import { sql, type Kysely } from "kysely";
import { uuidv7 } from "uuidv7";

// The READER's side of a charge. 0068 gave memberships a provider and an
// event inbox, and the ledger records the WRITER's 80% share — but nothing
// recorded what the reader themselves paid, which is what a billing
// history and a receipt are made of. 08.13 could not be built without it.
//
// Deliberately our own row rather than a live call to the provider on
// every page load: a reader's billing history must render when the
// provider is slow, and every field here already arrives in the
// transaction.completed webhook we accept today.

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("membershipPayment")
    .addColumn("id", "text", (col) => col.primaryKey())
    // The membership this charge renewed. Nullable because a charge can be
    // recorded before/without its membership row being resolvable (event
    // order), and losing the charge would be worse than losing the link.
    .addColumn("membershipId", "text")
    .addColumn("readerId", "text", (col) => col.notNull())
    .addColumn("writerId", "text", (col) => col.notNull())
    .addColumn("provider", "text", (col) => col.notNull())
    // One row per provider transaction, ever — this unique index IS the
    // idempotency, the same shape the ledger's [txn] guard uses.
    .addColumn("providerTransactionId", "text", (col) => col.notNull().unique())
    // What the reader is billed per month, in US cents. This is the price
    // captured in the checkout's custom_data — a verified field, unlike
    // the provider's tax breakdown, which is deliberately not stored.
    .addColumn("amountUsdCents", "integer", (col) => col.notNull())
    .addColumn("paidAt", "timestamptz", (col) => col.notNull())
    // Provider's own invoice/receipt number when it sends one. Nullable
    // and never invented: a receipt row without one simply shows none.
    .addColumn("invoiceNumber", "text")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await sql`create index "membershipPayment_reader" on "membershipPayment" ("readerId", "paidAt" desc)`.execute(
    db,
  );

  // Backfill from the event inbox. 0068 stores every webhook body verbatim
  // for exactly this kind of after-the-fact repair, and production already
  // holds real (sandbox) transactions from the founder's end-to-end test —
  // without this, his own billing history would open empty on day one.
  // Defensive by construction: anything that does not parse is skipped.
  const events = await sql<{ payloadJson: string; receivedAt: Date }>`
    select "payloadJson", "receivedAt" from "paymentEvent"
    where "type" = 'transaction.completed' and "processedAt" is not null
  `.execute(db);

  for (const row of events.rows) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(row.payloadJson) as Record<string, unknown>;
    } catch {
      continue;
    }
    const data = parsed.data as Record<string, unknown> | undefined;
    const custom = data?.custom_data as Record<string, unknown> | undefined;
    const transactionId = typeof data?.id === "string" ? data.id : null;
    if (
      !transactionId ||
      custom?.kind !== "membership" ||
      typeof custom.readerId !== "string" ||
      typeof custom.writerId !== "string" ||
      typeof custom.priceUsdCents !== "number"
    ) {
      continue;
    }
    // Same field the live handler takes, so a backfilled row and a new one
    // show the same thing rather than "Receipt BKW-1" beside "Ref txn_x".
    const invoiceNumber =
      typeof data?.invoice_number === "string" ? data.invoice_number : null;
    const occurred =
      typeof parsed.occurred_at === "string" ? new Date(parsed.occurred_at) : row.receivedAt;
    const paidAt = Number.isNaN(occurred.getTime()) ? row.receivedAt : occurred;

    await sql`
      insert into "membershipPayment"
        ("id", "membershipId", "readerId", "writerId", "provider",
         "providerTransactionId", "amountUsdCents", "paidAt", "invoiceNumber")
      values (
        ${uuidv7()},
        (select "id" from "membership"
          where "readerId" = ${custom.readerId} and "writerId" = ${custom.writerId}
          order by "startedAt" desc limit 1),
        ${custom.readerId}, ${custom.writerId}, 'paddle',
        ${transactionId}, ${custom.priceUsdCents}, ${paidAt}, ${invoiceNumber}
      )
      on conflict ("providerTransactionId") do nothing
    `.execute(db);
  }
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("membershipPayment").execute();
}
