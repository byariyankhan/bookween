import { describe, expect, it } from "vitest";
import { emailChangeCodeMatches, hashEmailChangeCode } from "@/server/email-change";

describe("email change code", () => {
  it("never stores the code itself", () => {
    const hash = hashEmailChangeCode("1234567");
    expect(hash).not.toContain("1234567");
    expect(hash).toHaveLength(64);
  });

  it("matches the right code and rejects a wrong one", () => {
    const hash = hashEmailChangeCode("1234567");
    expect(emailChangeCodeMatches("1234567", hash)).toBe(true);
    expect(emailChangeCodeMatches("1234568", hash)).toBe(false);
  });

  it("returns false rather than throwing on a corrupt stored hash", () => {
    // timingSafeEqual throws on a length mismatch, so the length check
    // has to come first — a corrupt row must not 500 the endpoint.
    expect(emailChangeCodeMatches("1234567", "short")).toBe(false);
  });
});
