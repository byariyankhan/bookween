import { describe, expect, it } from "vitest";
import {
  formatSignedUsdCents,
  formatUsd,
  formatUsdCents,
  RESERVING_WITHDRAWAL_STATUSES,
  spendableUsdCents,
} from "./earnings";

describe("money formatting", () => {
  it("renders cents as dollars with both decimal places", () => {
    expect(formatUsdCents(13700)).toBe("$137.00");
    expect(formatUsdCents(3250)).toBe("$32.50");
    expect(formatUsdCents(0)).toBe("$0.00");
    // 5 cents, not 5 dollars — the classic off-by-100 this rounds out.
    expect(formatUsdCents(5)).toBe("$0.05");
  });

  it("groups thousands, so a large balance is readable at a glance", () => {
    expect(formatUsdCents(1234567)).toBe("$12,345.67");
  });

  it("signs ledger amounts, and uses a real minus rather than a hyphen", () => {
    expect(formatSignedUsdCents(800)).toBe("+$8.00");
    // U+2212. At 13px a hyphen reads as a bullet, and the sign is the whole
    // meaning of the line.
    expect(formatSignedUsdCents(-800)).toBe("−$8.00");
    expect(formatSignedUsdCents(0)).toBe("+$0.00");
  });

  it("still formats plain dollar amounts", () => {
    expect(formatUsd(1)).toBe("$1.00");
  });
});

// The conversion every money-entering screen does. Kept as a test rather
// than a comment because the failure is silent: truncation loses a cent on
// values that are exactly representable in decimal but not in binary.
describe("dollars typed by a human, in cents", () => {
  const toCents = (dollars: number) => Math.round(dollars * 100);

  it("does not lose a cent to binary floating point", () => {
    expect(toCents(8.07)).toBe(807);
    expect(toCents(137.0)).toBe(13700);
    expect(toCents(0.29)).toBe(29);
    expect(toCents(4.35)).toBe(435);
    expect(toCents(16.08)).toBe(1608);
    // The bug this guards: 0.29 * 100 is 28.999999999999996, and 16.08 * 100
    // is 1607.9999999999998, so truncating pays a cent less than the amount
    // that was typed. Not every value is affected — 8.07 * 100 is exactly
    // 807 — which is why it survives a casual test and reaches the ledger.
    expect(Math.trunc(0.29 * 100)).toBe(28);
    expect(Math.trunc(16.08 * 100)).toBe(1607);
  });

  // A third decimal place has no single right answer, and which way it goes
  // depends on the binary value rather than on how the number is spelled.
  // 1.005 * 100 is 100.49999999999998, so it rounds DOWN; 2.675 * 100 is
  // exactly 267.5, so it rounds UP. Neither is a bug to fix — the lesson is
  // that no amount below a whole cent should reach this function, which is
  // why the admin reward form refuses a third decimal place rather than
  // rounding it silently.
  it("resolves a half-cent by its binary value, not its decimal spelling", () => {
    expect(toCents(1.005)).toBe(100);
    expect(toCents(2.675)).toBe(268);
  });
});

// The invariant that matters most in this system, walked through a full
// withdrawal lifecycle.
//
// What this models: a balance is the ledger's available total minus what
// open withdrawals reserve, where "open" is exactly
// RESERVING_WITHDRAWAL_STATUSES. It uses the same exported constant the
// query uses, so a change there fails here.
//
// What it does not prove: that the SQL in server/earnings.ts sums the rows
// this model assumes. That needs a database. It does pin the rules the SQL
// is meant to implement, and it fails loudly on the two changes that break
// them — which is what shipped before this test existed.
describe("a withdrawal through its whole life", () => {
  const LEDGER_EARNED = 150_00;

  // The ledger's own available total: earnings, plus the negative
  // `withdrawal` entry once staff mark the request paid.
  const ledgerAvailable = (paidOutUsdCents: number) => LEDGER_EARNED - paidOutUsdCents;
  const reserves = (status: string) =>
    (RESERVING_WITHDRAWAL_STATUSES as readonly string[]).includes(status);
  const available = (status: string, amount: number) =>
    spendableUsdCents(
      ledgerAvailable(status === "paid" ? amount : 0),
      reserves(status) ? amount : 0,
    );

  it("holds the money while the request is open", () => {
    expect(available("requested", 100_00)).toBe(50_00);
    expect(available("approved", 100_00)).toBe(50_00);
  });

  it("gives it back when the request does not go through", () => {
    expect(available("rejected", 100_00)).toBe(150_00);
    expect(available("failed", 100_00)).toBe(150_00);
  });

  // The one that was wrong. A paid request stops reserving, so without the
  // negative ledger entry the balance returned to 150_00 and the same money
  // could be withdrawn again, indefinitely.
  it("keeps it spent once it is paid, and does not spend it twice", () => {
    expect(available("paid", 100_00)).toBe(50_00);
    expect(reserves("paid")).toBe(false);
  });

  it("never shows a negative balance", () => {
    // A downward adjustment landing while a withdrawal is reserved.
    expect(spendableUsdCents(20_00, 100_00)).toBe(0);
  });
});
