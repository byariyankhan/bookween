// ---------------------------------------------------------------------------
// Money formatting and the numbers a writer is shown.
//
// What used to live here — a per-1,000-qualified-views rate and the Partner
// Program's 1,000-follower / 400,000-view thresholds — is gone with that
// model (2026-08-27). Earnings are no longer derived from a formula at all:
// they are rows in the ledger, and the ledger is the only source. Bookween
// Rewards deliberately publishes no formula, so there is nothing here to
// hold one.
// ---------------------------------------------------------------------------

export function formatUsdCents(cents: number): string {
  return formatUsd(cents / 100);
}

export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// A signed amount, as the ledger shows it: "+$8.00", "−$8.00". The minus is
// U+2212, not a hyphen — at the size these are rendered a hyphen reads as a
// bullet or a dash and the sign is the whole meaning of the line.
export function formatSignedUsdCents(cents: number): string {
  const sign = cents < 0 ? "−" : "+";
  return `${sign}${formatUsdCents(Math.abs(cents))}`;
}

// ---------------------------------------------------------------------------
// The balance rules.
//
// Here rather than in server/earnings.ts so they can be tested without a
// database, and so there is exactly one statement of them.
// ---------------------------------------------------------------------------

// A withdrawal reserves money from the moment it is requested until it is
// settled. `approved` still reserves: staff have accepted it and it is
// queued for the payout window, so it must not be spendable twice.
//
// `paid` is deliberately NOT here. A paid withdrawal stops reserving because
// the money has left, and what records it leaving is a negative `withdrawal`
// entry in the ledger, written in the same transaction that marks it paid.
// Adding "paid" to this list would subtract the same payout twice; removing
// the ledger entry would subtract it zero times and let the writer withdraw
// it again. Change either one and you must change the other.
export const RESERVING_WITHDRAWAL_STATUSES = ["requested", "approved"] as const;

// What a writer may withdraw right now.
//
// Floored at zero: a downward adjustment landing while a withdrawal is
// reserved can push this negative, and a negative "available" is nonsense on
// screen and a trap for the withdrawal check.
export function spendableUsdCents(
  availableFromLedgerUsdCents: number,
  reservedByWithdrawalsUsdCents: number,
): number {
  return Math.max(0, availableFromLedgerUsdCents - reservedByWithdrawalsUsdCents);
}
