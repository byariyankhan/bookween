// The commercial constants of a membership payment, in one place — the
// webhook handler computes ledger amounts from these, and the policy pages
// quote them, so the split can never drift between what is promised and
// what is paid.

// The writer keeps 80% of their membership price; Bookween retains 20%.
// Stated in the investor brief and on the monetization pages as a flat
// rate — "the same for the first writer and the thousandth" — so this is
// deliberately a constant, not a per-writer column.
export const WRITER_REVENUE_SHARE_PERCENT = 80;

// A membership payment sits in Pending for this long before it counts
// toward Available. This is the chargeback/refund buffer: a card payment
// can be disputed weeks after it settles, and money that has already been
// withdrawn cannot be clawed back gracefully. Founder-tunable, HERE and
// nowhere else.
export const EARNINGS_PENDING_DAYS = 14;

// The writer's share of one membership payment, in US cents. Rounded to
// the nearest cent; on a price that does not split evenly the platform
// absorbs the rounding, not the writer (Math.round, not Math.floor).
export function writerShareUsdCents(priceUsdCents: number): number {
  return Math.round((priceUsdCents * WRITER_REVENUE_SHARE_PERCENT) / 100);
}

// When a payment recorded now becomes available to withdraw.
export function earningsAvailableAt(from: Date): Date {
  return new Date(from.getTime() + EARNINGS_PENDING_DAYS * 24 * 60 * 60 * 1000);
}
