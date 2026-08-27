import { describe, expect, it } from "vitest";
import {
  membershipRowMeta,
  monthlyTotalUsdCents,
  nextRenewal,
} from "@/lib/memberships";

describe("monthlyTotalUsdCents", () => {
  it("counts only what will be charged again", () => {
    expect(
      monthlyTotalUsdCents([
        { status: "active", priceUsdCents: 1000, currentPeriodEnd: null },
        { status: "active", priceUsdCents: 800, currentPeriodEnd: null },
        // Cancelled: still readable until the period ends, never billed
        // again, so it must not inflate what the reader is told they spend.
        { status: "canceled", priceUsdCents: 700, currentPeriodEnd: null },
      ]),
    ).toBe(1800);
  });

  it("is zero with nothing active", () => {
    expect(monthlyTotalUsdCents([])).toBe(0);
  });
});

describe("nextRenewal", () => {
  const now = new Date("2026-08-27T00:00:00Z");

  it("picks the soonest renewal still ahead", () => {
    const result = nextRenewal(
      [
        { status: "active", priceUsdCents: 1000, currentPeriodEnd: "2026-10-05T00:00:00Z" },
        { status: "active", priceUsdCents: 800, currentPeriodEnd: "2026-09-12T00:00:00Z" },
      ],
      now,
    );
    expect(result?.toISOString()).toBe("2026-09-12T00:00:00.000Z");
  });

  it("ignores cancelled memberships and dates already past", () => {
    expect(
      nextRenewal(
        [
          { status: "canceled", priceUsdCents: 700, currentPeriodEnd: "2026-08-30T00:00:00Z" },
          { status: "active", priceUsdCents: 900, currentPeriodEnd: "2026-08-01T00:00:00Z" },
        ],
        now,
      ),
    ).toBeNull();
  });

  it("is null when no membership has a billing period yet", () => {
    expect(
      nextRenewal([{ status: "active", priceUsdCents: 1000, currentPeriodEnd: null }], now),
    ).toBeNull();
  });
});

describe("membershipRowMeta", () => {
  it("keeps saying when a cancelled membership's access ends", () => {
    expect(
      membershipRowMeta({
        status: "canceled",
        startedAt: "2026-06-01T00:00:00Z",
        currentPeriodEnd: "2026-09-30T00:00:00Z",
      }),
    ).toBe("Canceled · access until 30 Sept");
  });

  it("falls back to the start date rather than inventing a renewal", () => {
    expect(
      membershipRowMeta({
        status: "active",
        startedAt: "2026-08-01T00:00:00Z",
        currentPeriodEnd: null,
      }),
    ).toBe("Started Aug 2026");
  });
});
