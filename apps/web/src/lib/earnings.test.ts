import { describe, expect, it } from "vitest";
import { formatSignedUsdCents, formatUsd, formatUsdCents } from "./earnings";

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
