import { describe, expect, it } from "vitest";
import { avatarHexForId, colorForId, estimateReadMinutes, estimateReadMinutesRaw, formatShortDate } from "@/lib/feed-format";

const docOf = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

describe("estimateReadMinutes", () => {
  it("never reports zero minutes for a real article", () => {
    expect(estimateReadMinutes(docOf("three words here"))).toBe(1);
  });

  it("scales with word count", () => {
    expect(estimateReadMinutes(docOf("word ".repeat(600)))).toBe(3);
  });

  it("keeps the raw value unrounded, because averaging rounded minutes compounds error", () => {
    expect(estimateReadMinutesRaw(docOf("word ".repeat(100)))).toBeCloseTo(0.5);
    expect(estimateReadMinutes(docOf("word ".repeat(100)))).toBe(1);
  });
});

describe("formatShortDate", () => {
  it("puts the day before the month", () => {
    // en-GB, not en-US: "14 Feb 2026", never "Feb 14, 2026".
    expect(formatShortDate(new Date(Date.UTC(2026, 1, 14)))).toBe("14 Feb 2026");
  });
});

describe("colorForId", () => {
  it("gives the same author the same colour every render", () => {
    expect(colorForId("user-abc")).toBe(colorForId("user-abc"));
  });

  it("stays inside the twelve-colour palette", () => {
    for (const id of ["a", "b", "c", "some-uuid-v7-value", ""]) {
      const color = colorForId(id);
      expect(color).toBeGreaterThanOrEqual(1);
      expect(color).toBeLessThanOrEqual(12);
    }
  });

  it("agrees with the hex palette, so one person is not two different colours", () => {
    // Notifications render an inline hex; cards render a Tailwind class.
    // They must index the same palette slot for the same id.
    const id = "user-abc";
    expect(avatarHexForId(id)).toBe(
      ["#1e7864","#8c50a0","#285aa0","#b43c50","#146450","#503c8c","#a06428","#285078","#642850","#3c825a","#965032","#326496"][colorForId(id) - 1],
    );
  });
});
