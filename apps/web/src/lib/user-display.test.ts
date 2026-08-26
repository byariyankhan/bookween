import { describe, expect, it } from "vitest";
import { getInitials } from "@/lib/user-display";

describe("getInitials", () => {
  it("uses the first and last word", () => {
    expect(getInitials("Ariyan Khan")).toBe("AK");
    expect(getInitials("Mary Jane Watson")).toBe("MW");
  });

  it("uses two letters of a single name", () => {
    expect(getInitials("Prince")).toBe("PR");
  });

  it("ignores extra whitespace", () => {
    expect(getInitials("   Ariyan    Khan   ")).toBe("AK");
  });

  it("returns empty rather than crashing on an empty name", () => {
    expect(getInitials("")).toBe("");
    expect(getInitials("   ")).toBe("");
  });

  it("handles a non-Latin name without throwing", () => {
    expect(() => getInitials("আরিয়ান খান")).not.toThrow();
  });
});
