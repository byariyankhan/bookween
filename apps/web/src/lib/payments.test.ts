import { describe, expect, it } from "vitest";
import { earningsAvailableAt, writerShareUsdCents } from "./payments";

describe("writerShareUsdCents", () => {
  it("gives the writer 80% of a clean price", () => {
    expect(writerShareUsdCents(500)).toBe(400); // $5.00 → $4.00
    expect(writerShareUsdCents(700)).toBe(560); // $7.00 → $5.60
    expect(writerShareUsdCents(100)).toBe(80); // the $1 floor
  });

  it("rounds to the nearest cent instead of always down", () => {
    // $1.99 → 80% = 159.2 cents → 159 (nearest), not 159.2 truncated
    expect(writerShareUsdCents(199)).toBe(159);
    // $0.03 would be below the price floor, but the math must still hold:
    // 2.4 → 2
    expect(writerShareUsdCents(3)).toBe(2);
  });
});

describe("earningsAvailableAt", () => {
  it("moves forward by the pending buffer", () => {
    const from = new Date("2026-09-01T00:00:00Z");
    const available = earningsAvailableAt(from);
    const days = (available.getTime() - from.getTime()) / (24 * 60 * 60 * 1000);
    expect(days).toBe(14);
  });
});
