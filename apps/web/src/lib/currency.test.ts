import { describe, expect, it } from "vitest";
import { BDT_PER_USD, bdtEquivalentFromUsdCents, formatUsdCents, parseUsdToCents } from "@/lib/currency";

// Prices are integer cents everywhere on purpose — money and floating point
// do not mix. These pin that the parsing/formatting round trip never drifts.
describe("formatUsdCents", () => {
  it("trims .00 so a whole-dollar price reads clean", () => {
    expect(formatUsdCents(100)).toBe("$1");
    expect(formatUsdCents(1000)).toBe("$10");
  });

  it("keeps two decimals otherwise", () => {
    expect(formatUsdCents(199)).toBe("$1.99");
    expect(formatUsdCents(150)).toBe("$1.50");
  });
});

describe("parseUsdToCents", () => {
  it("accepts the shapes a writer actually types", () => {
    expect(parseUsdToCents("1")).toBe(100);
    expect(parseUsdToCents("1.99")).toBe(199);
    expect(parseUsdToCents(".99")).toBe(99);
    expect(parseUsdToCents(" 2.50 ")).toBe(250);
  });

  it("refuses more than two decimals, and non-amounts", () => {
    expect(parseUsdToCents("1.999")).toBeNull();
    expect(parseUsdToCents("abc")).toBeNull();
    expect(parseUsdToCents("")).toBeNull();
    expect(parseUsdToCents(".")).toBeNull();
    expect(parseUsdToCents("-1")).toBeNull();
  });

  it("round-trips through formatting without drift", () => {
    for (const typed of ["1", "1.99", "9.05", "1000"]) {
      const cents = parseUsdToCents(typed);
      expect(cents).not.toBeNull();
      expect(Number.isInteger(cents)).toBe(true);
      expect(parseUsdToCents(formatUsdCents(cents as number).slice(1))).toBe(cents);
    }
  });
});

describe("bdtEquivalentFromUsdCents", () => {
  it("converts at the single rate constant and returns whole taka", () => {
    expect(bdtEquivalentFromUsdCents(100)).toBe(BDT_PER_USD);
    expect(Number.isInteger(bdtEquivalentFromUsdCents(199))).toBe(true);
  });
});
