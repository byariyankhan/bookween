import { describe, expect, it } from "vitest";
import { COVER_MIN_WIDTH, COVER_RECOMMENDED_SIZE, coverImageAdvice } from "./cover-image";

describe("coverImageAdvice", () => {
  it("accepts the recommended size", () => {
    const advice = coverImageAdvice(1600, 900);
    expect(advice.tone).toBe("info");
    expect(advice.text).toBe("1600×900 · 16:9");
  });

  it("accepts the minimum size", () => {
    expect(coverImageAdvice(COVER_MIN_WIDTH, 720).tone).toBe("info");
  });

  it("warns below the minimum width even at a perfect 16:9", () => {
    // The whole point: a correctly-shaped but small image still renders
    // soft across a desktop article page, so shape alone is not enough.
    const advice = coverImageAdvice(800, 450);
    expect(advice.tone).toBe("warn");
    expect(advice.text).toContain("800×450");
    expect(advice.text).toContain(String(COVER_MIN_WIDTH));
    expect(advice.text).toContain(COVER_RECOMMENDED_SIZE);
  });

  it("names the right edges for an image taller than 16:9", () => {
    const advice = coverImageAdvice(1600, 1200); // 4:3
    expect(advice.tone).toBe("warn");
    expect(advice.text).toContain("top and bottom");
  });

  it("names the right edges for an image wider than 16:9", () => {
    const advice = coverImageAdvice(3000, 600); // 5:1
    expect(advice.tone).toBe("warn");
    expect(advice.text).toContain("sides");
  });

  it("does not nag about a ratio close enough that nothing visible is lost", () => {
    expect(coverImageAdvice(1600, 850).tone).toBe("info"); // 1.88
    expect(coverImageAdvice(1600, 1000).tone).toBe("info"); // 1.60
  });

  it("says nothing at all before an image has loaded", () => {
    expect(coverImageAdvice(0, 0).text).toBe("");
  });
});
