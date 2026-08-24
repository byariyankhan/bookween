// Platform currency: US dollars are the canonical currency for every
// price on Bookween (membership prices here; the earnings rate already
// lives in src/lib/earnings.ts, also in USD). Taka only ever appears as a
// conversion at payment time — the founder's plan: during Bangladesh
// testing, payments are collected in BDT via bKash at the fixed rate
// below; when international dollar payments arrive, they charge the USD
// amount directly and NOTHING in this codebase changes except the payment
// integration itself.

// ৳ per $1 — founder-updatable, HERE and nowhere else. Used to compute
// the taka amount actually collected at checkout (and shown as an
// approximation to writers setting their price). Not displayed as a
// "rate" to users anywhere.
export const BDT_PER_USD = 122;

// Membership price bounds, in cents ($1 – $1,000 per month).
export const MEMBERSHIP_MIN_USD_CENTS = 100;
export const MEMBERSHIP_MAX_USD_CENTS = 100_000;

// "$1", "$1.99" — trims ".00" so whole-dollar prices read clean.
export function formatUsdCents(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

// The whole-taka equivalent a Bangladeshi payer would be charged today.
export function bdtEquivalentFromUsdCents(cents: number): number {
  return Math.round((cents / 100) * BDT_PER_USD);
}

// Parses a writer-typed dollar amount ("1", "1.99", ".99") into integer
// cents; null when it isn't a valid amount with at most 2 decimals.
export function parseUsdToCents(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d*(\.\d{1,2})?$/.test(trimmed) || trimmed === "" || trimmed === ".") return null;
  return Math.round(Number.parseFloat(trimmed) * 100);
}
