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
