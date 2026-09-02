import { uuidv7 } from "uuidv7";
import { formatUsdCents } from "@/lib/earnings";
import { MEMBERSHIP_MAX_USD_CENTS, MEMBERSHIP_MIN_USD_CENTS } from "@/lib/currency";
import { earningsAvailableAt, writerShareUsdCents } from "@/lib/payments";
import { db } from "@/server/db/client";
import { recordEarnings } from "@/server/earnings";
import type { MembershipCustomData } from "@/server/payments/paddle";

// What a Paddle webhook does to OUR tables. Kept apart from the route (so
// the HTTP shell stays thin) and from the adapter (this file is about
// memberships and the ledger, not about Paddle's transport).
//
// Idempotency model: one paymentEvent row per provider event id, inserted
// before processing. A redelivered event finds its row; `processedAt` set
// means done (skip), null means a previous attempt failed and the retry
// may run. Processing itself is written to be re-runnable: upserts, and a
// per-transaction guard on the ledger.

type PaddleEvent = {
  event_id: string;
  event_type: string;
  occurred_at: string;
  data: Record<string, unknown>;
};

export type WebhookOutcome = "processed" | "already_processed" | "ignored";

function parseCustomData(value: unknown): MembershipCustomData | null {
  if (typeof value !== "object" || value === null) return null;
  const data = value as Record<string, unknown>;
  if (data.kind !== "membership") return null;
  const { readerId, writerId, priceUsdCents } = data;
  if (typeof readerId !== "string" || readerId === "") return null;
  if (typeof writerId !== "string" || writerId === "") return null;
  if (
    typeof priceUsdCents !== "number" ||
    !Number.isInteger(priceUsdCents) ||
    priceUsdCents < MEMBERSHIP_MIN_USD_CENTS ||
    priceUsdCents > MEMBERSHIP_MAX_USD_CENTS
  ) {
    return null;
  }
  return { kind: "membership", readerId, writerId, priceUsdCents };
}

function asDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

// The membership row a subscription id points at — created on the first
// event that proves a paid subscription exists, updated by every later
// one. Safe under either event order (activation and first payment race).
async function ensureMembership({
  subscriptionId,
  customData,
  periodEnd,
}: {
  subscriptionId: string;
  customData: MembershipCustomData;
  periodEnd: Date | null;
}): Promise<void> {
  const byRef = await db
    .selectFrom("membership")
    .select(["id"])
    .where("providerRef", "=", subscriptionId)
    .executeTakeFirst();

  if (byRef) {
    await db
      .updateTable("membership")
      .set({
        status: "active",
        canceledAt: null,
        ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
      })
      .where("id", "=", byRef.id)
      .execute();
    return;
  }

  // An active row for the pair without a provider yet (should not happen in
  // practice — production had zero memberships before billing existed — but
  // claiming it beats violating the one-active-per-pair index).
  const existingActive = await db
    .selectFrom("membership")
    .select(["id"])
    .where("readerId", "=", customData.readerId)
    .where("writerId", "=", customData.writerId)
    .where("status", "=", "active")
    .executeTakeFirst();

  if (existingActive) {
    await db
      .updateTable("membership")
      .set({
        provider: "paddle",
        providerRef: subscriptionId,
        priceUsdCents: customData.priceUsdCents,
        ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
      })
      .where("id", "=", existingActive.id)
      .execute();
    return;
  }

  await db
    .insertInto("membership")
    .values({
      id: uuidv7(),
      readerId: customData.readerId,
      writerId: customData.writerId,
      priceUsdCents: customData.priceUsdCents,
      status: "active",
      provider: "paddle",
      providerRef: subscriptionId,
      currentPeriodEnd: periodEnd,
    })
    .execute();
}

async function handleSubscriptionActivated(event: PaddleEvent): Promise<WebhookOutcome> {
  const subscriptionId = typeof event.data.id === "string" ? event.data.id : null;
  const customData = parseCustomData(event.data.custom_data);
  if (!subscriptionId || !customData) return "ignored";

  const period = event.data.current_billing_period as Record<string, unknown> | null;
  await ensureMembership({
    subscriptionId,
    customData,
    periodEnd: asDate(period?.ends_at),
  });
  return "processed";
}

async function handleTransactionCompleted(event: PaddleEvent): Promise<WebhookOutcome> {
  const transactionId = typeof event.data.id === "string" ? event.data.id : null;
  const customData = parseCustomData(event.data.custom_data);
  if (!transactionId || !customData) return "ignored";

  const subscriptionId =
    typeof event.data.subscription_id === "string" ? event.data.subscription_id : null;
  if (subscriptionId) {
    const period = event.data.billing_period as Record<string, unknown> | null;
    await ensureMembership({
      subscriptionId,
      customData,
      periodEnd: asDate(period?.ends_at),
    });
  }

  // One ledger row per Paddle transaction, ever — the paymentEvent
  // idempotency already prevents replays of THIS event, and this guard
  // additionally prevents a different event type from double-crediting the
  // same charge if Paddle ever sends one.
  const alreadyCredited = await db
    .selectFrom("earningsEntry")
    .select("id")
    .where("description", "like", `%[${transactionId}]%`)
    .executeTakeFirst();
  if (alreadyCredited) return "already_processed";

  // The reader's own record of the charge (0070). Written before the
  // ledger row so a failure here retries the whole event rather than
  // leaving a credited writer with no receipt for the reader. Its unique
  // index on the transaction id is what makes the retry safe.
  await db
    .insertInto("membershipPayment")
    .values({
      id: uuidv7(),
      membershipId: subscriptionId
        ? ((
            await db
              .selectFrom("membership")
              .select("id")
              .where("providerRef", "=", subscriptionId)
              .executeTakeFirst()
          )?.id ?? null)
        : null,
      readerId: customData.readerId,
      writerId: customData.writerId,
      provider: "paddle",
      providerTransactionId: transactionId,
      amountUsdCents: customData.priceUsdCents,
      paidAt: asDate(event.occurred_at) ?? new Date(),
      // Paddle sends an invoice number on a completed transaction; taken
      // when present, left null when not. Never derived from anything.
      invoiceNumber:
        typeof event.data.invoice_number === "string" ? event.data.invoice_number : null,
    })
    .onConflict((oc) => oc.column("providerTransactionId").doNothing())
    .execute();

  const share = writerShareUsdCents(customData.priceUsdCents);
  await recordEarnings({
    id: uuidv7(),
    userId: customData.writerId,
    kind: "membership_payment",
    amountUsdCents: share,
    // Server-written, and it carries the provider's transaction id so any
    // row can be traced to the charge behind it. The bracket form is what
    // the double-credit guard above matches on.
    description: `Membership payment — your 80% of ${formatUsdCents(customData.priceUsdCents)}/mo [${transactionId}]`,
    availableAt: earningsAvailableAt(new Date()),
  });
  return "processed";
}

async function handleSubscriptionUpdated(event: PaddleEvent): Promise<WebhookOutcome> {
  const subscriptionId = typeof event.data.id === "string" ? event.data.id : null;
  if (!subscriptionId) return "ignored";
  const period = event.data.current_billing_period as Record<string, unknown> | null;
  const periodEnd = asDate(period?.ends_at);
  if (!periodEnd) return "ignored";

  await db
    .updateTable("membership")
    .set({ currentPeriodEnd: periodEnd })
    .where("providerRef", "=", subscriptionId)
    .execute();
  return "processed";
}

async function handleSubscriptionCanceled(event: PaddleEvent): Promise<WebhookOutcome> {
  const subscriptionId = typeof event.data.id === "string" ? event.data.id : null;
  if (!subscriptionId) return "ignored";

  await db
    .updateTable("membership")
    .set({
      status: "canceled",
      canceledAt: asDate(event.data.canceled_at) ?? new Date(event.occurred_at),
    })
    .where("providerRef", "=", subscriptionId)
    .where("status", "=", "active")
    .execute();
  return "processed";
}

// ---------------------------------------------------------------------------
// Refunds and chargebacks. Paddle models both as ADJUSTMENTS against a
// transaction; a refund arrives pending approval and later flips to
// approved, a chargeback arrives approved. Either way the writer's share
// of that charge comes back OUT of the ledger as a negative `refund` row —
// and because a balance is a plain SUM over immutable rows, a writer who
// was already paid out simply goes negative, and their next income fills
// the hole before anything becomes withdrawable again (founder's rule,
// 2026-09-01). availableAt is null on purpose: a clawback bites NOW, it
// does not sit in Pending.
//
// Policy, stated honestly: ANY approved refund/chargeback reverses the
// FULL writer share of that transaction, once — on a partial refund the
// platform absorbs the difference. Rare enough to be the safe default,
// and a per-cent proration would need the original tax breakdown this
// system deliberately does not store. A reversed chargeback (the writer
// wins the dispute) re-credits the same amount.
// ---------------------------------------------------------------------------

async function findMembershipPaymentByTransaction(transactionId: string) {
  return db
    .selectFrom("earningsEntry")
    .select(["id", "userId", "amountUsdCents"])
    .where("kind", "=", "membership_payment")
    .where("description", "like", `%[${transactionId}]%`)
    .executeTakeFirst();
}

async function handleAdjustment(event: PaddleEvent): Promise<WebhookOutcome> {
  const action = typeof event.data.action === "string" ? event.data.action : null;
  const status = typeof event.data.status === "string" ? event.data.status : null;
  const transactionId =
    typeof event.data.transaction_id === "string" ? event.data.transaction_id : null;
  if (!action || !transactionId) return "ignored";

  const isClawback =
    (action === "refund" || action === "chargeback") && status === "approved";
  const isReinstatement =
    (action === "refund_reverse" || action === "chargeback_reverse") &&
    (status === "approved" || status === "reversed");
  if (!isClawback && !isReinstatement) return "ignored";

  const original = await findMembershipPaymentByTransaction(transactionId);
  if (!original) return "ignored"; // not one of our membership charges

  if (isClawback) {
    // Once per transaction — a redelivered or duplicate adjustment event
    // must not claw the same share back twice.
    const existing = await db
      .selectFrom("earningsEntry")
      .select("id")
      .where("kind", "=", "refund")
      .where("description", "like", `%[${transactionId}]%`)
      .executeTakeFirst();
    if (existing) return "already_processed";

    await recordEarnings({
      id: uuidv7(),
      userId: original.userId,
      kind: "refund",
      amountUsdCents: -original.amountUsdCents,
      description: `${action === "chargeback" ? "Chargeback" : "Refund"} — membership payment reversed [${transactionId}]`,
      availableAt: null,
    });
    return "processed";
  }

  // Reinstatement: the clawback row must exist, and only one re-credit.
  const clawback = await db
    .selectFrom("earningsEntry")
    .select("id")
    .where("kind", "=", "refund")
    .where("description", "like", `%[${transactionId}]%`)
    .executeTakeFirst();
  if (!clawback) return "ignored";

  const reinstated = await db
    .selectFrom("earningsEntry")
    .select("id")
    .where("kind", "=", "adjustment")
    .where("description", "like", `%reinstated [${transactionId}]%`)
    .executeTakeFirst();
  if (reinstated) return "already_processed";

  await recordEarnings({
    id: uuidv7(),
    userId: original.userId,
    kind: "adjustment",
    amountUsdCents: original.amountUsdCents,
    description: `Dispute resolved in your favor — membership payment reinstated [${transactionId}]`,
    availableAt: null,
  });
  return "processed";
}

// The exported entry point: record the event, then act on it. Throws on a
// processing failure AFTER writing the error to the inbox row — the route
// turns that into a 500, which is what makes Paddle redeliver.
export async function recordAndProcessPaddleEvent(rawBody: string): Promise<WebhookOutcome> {
  const event = JSON.parse(rawBody) as PaddleEvent;
  if (typeof event.event_id !== "string" || typeof event.event_type !== "string") {
    throw new Error("Paddle event missing event_id/event_type");
  }

  const inserted = await db
    .insertInto("paymentEvent")
    .values({
      id: event.event_id,
      provider: "paddle",
      type: event.event_type,
      payloadJson: rawBody,
    })
    .onConflict((oc) => oc.column("id").doNothing())
    .executeTakeFirst();

  if (Number(inserted.numInsertedOrUpdatedRows ?? 0) === 0) {
    const existing = await db
      .selectFrom("paymentEvent")
      .select("processedAt")
      .where("id", "=", event.event_id)
      .executeTakeFirst();
    if (existing?.processedAt) return "already_processed";
    // Row exists but never finished processing — a retry is allowed to run.
  }

  try {
    let outcome: WebhookOutcome;
    switch (event.event_type) {
      case "subscription.activated":
        outcome = await handleSubscriptionActivated(event);
        break;
      case "transaction.completed":
        outcome = await handleTransactionCompleted(event);
        break;
      case "subscription.updated":
        outcome = await handleSubscriptionUpdated(event);
        break;
      case "subscription.canceled":
        outcome = await handleSubscriptionCanceled(event);
        break;
      case "adjustment.created":
      case "adjustment.updated":
        outcome = await handleAdjustment(event);
        break;
      default:
        // Not an event this app acts on. Marked processed so redeliveries
        // stop; the payload stays in the inbox for audit.
        outcome = "ignored";
    }

    await db
      .updateTable("paymentEvent")
      .set({ processedAt: new Date(), error: null })
      .where("id", "=", event.event_id)
      .execute();
    return outcome;
  } catch (error) {
    await db
      .updateTable("paymentEvent")
      .set({ error: error instanceof Error ? error.message : String(error) })
      .where("id", "=", event.event_id)
      .execute();
    throw error;
  }
}
