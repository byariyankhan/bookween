import { sql } from "kysely";
import { db } from "@/server/db/client";
import type { EarningsEntryKind } from "@/server/db/schema";

// The one place a balance is computed, from the one place money is recorded.
//
// The model this replaced computed earnings live as qualified views times a
// rate, which meant the number could change retroactively when a view was
// recounted and could never be explained to a writer after the fact. Every
// figure below is a SUM over immutable rows instead.

export const MIN_WITHDRAWAL_USD_CENTS = 100_00;

// Bookween's payout window, shown to writers and enforced by nothing here:
// staff process approved payouts inside it. Stated in one place so the
// screens and the emails cannot drift apart.
export const PAYOUT_WINDOW_LABEL = "14th–21st of the following month";

export type EarningsBalance = {
  // What could be withdrawn right now: available entries, minus what open
  // withdrawal requests have already reserved.
  availableUsdCents: number;
  // Entries still inside their pending period.
  pendingUsdCents: number;
  // Withdrawals that actually completed.
  paidOutUsdCents: number;
  // Reserved by a withdrawal that is requested or approved but not yet paid.
  reservedUsdCents: number;
};

export type EarningsMonth = {
  membershipsUsdCents: number;
  rewardsUsdCents: number;
  adjustmentsUsdCents: number;
};

export type LedgerEntry = {
  id: string;
  kind: EarningsEntryKind;
  amountUsdCents: number;
  description: string;
  createdAt: Date;
  isPending: boolean;
};

// Withdrawals that have reserved money but not yet paid it out. `approved`
// counts as reserved too: staff have accepted it and it is queued for the
// payout window, so it must not be spendable twice.
const RESERVING_STATUSES = ["requested", "approved"] as const;

export async function getEarningsBalance(userId: string): Promise<EarningsBalance> {
  const now = new Date();

  const [entries, withdrawals] = await Promise.all([
    db
      .selectFrom("earningsEntry")
      .select((eb) => [
        eb.fn
          .coalesce(
            eb.fn.sum<string>(
              eb
                .case()
                .when(sql<boolean>`"availableAt" is null or "availableAt" <= ${now}`)
                .then(eb.ref("amountUsdCents"))
                .else(0)
                .end(),
            ),
            eb.val("0"),
          )
          .as("available"),
        eb.fn
          .coalesce(
            eb.fn.sum<string>(
              eb
                .case()
                .when(sql<boolean>`"availableAt" is not null and "availableAt" > ${now}`)
                .then(eb.ref("amountUsdCents"))
                .else(0)
                .end(),
            ),
            eb.val("0"),
          )
          .as("pending"),
      ])
      .where("userId", "=", userId)
      .executeTakeFirstOrThrow(),
    db
      .selectFrom("withdrawalRequest")
      .select((eb) => [
        eb.fn
          .coalesce(
            eb.fn.sum<string>(
              eb
                .case()
                .when("status", "in", RESERVING_STATUSES)
                .then(eb.ref("amountUsdCents"))
                .else(0)
                .end(),
            ),
            eb.val("0"),
          )
          .as("reserved"),
        eb.fn
          .coalesce(
            eb.fn.sum<string>(
              eb.case().when("status", "=", "paid").then(eb.ref("amountUsdCents")).else(0).end(),
            ),
            eb.val("0"),
          )
          .as("paid"),
      ])
      .where("userId", "=", userId)
      .executeTakeFirstOrThrow(),
  ]);

  const reserved = Number(withdrawals.reserved);
  return {
    // Never negative, even if an adjustment lands while a withdrawal is
    // reserved: a negative "available" would be nonsense on screen and a
    // trap for the withdrawal check.
    availableUsdCents: Math.max(0, Number(entries.available) - reserved),
    pendingUsdCents: Number(entries.pending),
    paidOutUsdCents: Number(withdrawals.paid),
    reservedUsdCents: reserved,
  };
}

// This calendar month, split the way the dashboard shows it. Deliberately
// by createdAt rather than availableAt: the writer is being told what they
// earned this month, not what became spendable this month.
export async function getEarningsThisMonth(userId: string): Promise<EarningsMonth> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const rows = await db
    .selectFrom("earningsEntry")
    .select((eb) => ["kind", eb.fn.sum<string>("amountUsdCents").as("total")])
    .where("userId", "=", userId)
    .where("createdAt", ">=", monthStart)
    .groupBy("kind")
    .execute();

  const total = (kind: EarningsEntryKind) =>
    Number(rows.find((row) => row.kind === kind)?.total ?? 0);

  return {
    membershipsUsdCents: total("membership_payment"),
    rewardsUsdCents: total("reward"),
    // Refunds and adjustments are one line on the dashboard: both are
    // corrections, and a writer does not need the distinction to read it.
    adjustmentsUsdCents: total("adjustment") + total("refund"),
  };
}

export async function getRecentLedger(userId: string, limit = 20): Promise<LedgerEntry[]> {
  const now = new Date();
  const rows = await db
    .selectFrom("earningsEntry")
    .select(["id", "kind", "amountUsdCents", "description", "availableAt", "createdAt"])
    .where("userId", "=", userId)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .execute();

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    amountUsdCents: row.amountUsdCents,
    description: row.description,
    createdAt: row.createdAt,
    isPending: row.availableAt != null && row.availableAt > now,
  }));
}

// The only way a row enters the ledger. Not exported as a generic "update
// balance" on purpose: there is no such operation, and adding one later
// would be the moment this stops being auditable.
export async function recordEarnings(entry: {
  id: string;
  userId: string;
  kind: EarningsEntryKind;
  amountUsdCents: number;
  description: string;
  availableAt?: Date | null;
  createdByAdminId?: string | null;
}): Promise<void> {
  await db
    .insertInto("earningsEntry")
    .values({
      id: entry.id,
      userId: entry.userId,
      kind: entry.kind,
      amountUsdCents: entry.amountUsdCents,
      description: entry.description,
      availableAt: entry.availableAt ?? null,
      createdByAdminId: entry.createdByAdminId ?? null,
    })
    .execute();
}
