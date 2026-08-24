// ---------------------------------------------------------------------------
// Earnings configuration — single source of truth.
//
// The rate was set by the founder on 2026-08-24: ৳10 per 1,000 qualified
// views. He said explicitly he will update this number in the future —
// change it HERE and nowhere else; every display and calculation reads it
// from this constant.
// ---------------------------------------------------------------------------
export const EARNINGS_BDT_PER_1000_QUALIFIED_VIEWS = 10;

// Monetization-programme eligibility thresholds (from the eligibility
// screen's criteria). Also founder-updatable, here only.
export const MONETIZATION_MIN_FOLLOWERS = 1000;
export const MONETIZATION_MIN_QUALIFIED_VIEWS = 400_000;

// A "qualified view" — the founder's definition, 2026-08-24:
//   1. the author's own views of their own article never count;
//   2. the same person viewing the same article repeatedly counts once.
// Implemented as: one `postRead` row per (post, signed-in reader), author
// excluded. Signed-in readers only — an account is the reliable "same
// person" identity; the anonymous localStorage visitor id the public
// viewCount once used is trivially resettable, which is unacceptable for
// money. (The public per-article `viewCount` stays the deliberately-raw
// every-load counter; qualified views are private to the writer.)
export function earningsBdtForViews(qualifiedViews: number): number {
  return (qualifiedViews / 1000) * EARNINGS_BDT_PER_1000_QUALIFIED_VIEWS;
}

export function formatBdt(amount: number): string {
  return `৳${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
