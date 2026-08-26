import { describe, expect, it } from "vitest";
import { canonicalizeEmail } from "@/lib/email";

// This is the whole defence against one person farming unlimited accounts
// off a single real inbox, so it is worth pinning precisely.
describe("canonicalizeEmail", () => {
  it("treats Gmail dots and plus-addresses as the same real inbox", () => {
    expect(canonicalizeEmail("t.e.st+news@gmail.com")).toBe(canonicalizeEmail("test@gmail.com"));
  });

  it("treats googlemail.com as gmail.com", () => {
    expect(canonicalizeEmail("test@googlemail.com")).toBe("test@gmail.com");
  });

  it("strips a plus-suffix on any domain, since sub-addressing is not Gmail-only", () => {
    expect(canonicalizeEmail("user+work@outlook.com")).toBe("user@outlook.com");
  });

  it("keeps dots outside Gmail, where they are significant", () => {
    expect(canonicalizeEmail("first.last@outlook.com")).toBe("first.last@outlook.com");
    expect(canonicalizeEmail("first.last@outlook.com")).not.toBe(canonicalizeEmail("firstlast@outlook.com"));
  });

  it("ignores case and surrounding whitespace", () => {
    expect(canonicalizeEmail("  Test@Gmail.COM ")).toBe("test@gmail.com");
  });

  it("does not distinguish two different real Gmail accounts", () => {
    expect(canonicalizeEmail("alice@gmail.com")).not.toBe(canonicalizeEmail("bob@gmail.com"));
  });

  it("leaves a string with no @ alone rather than inventing a domain", () => {
    expect(canonicalizeEmail("notanemail")).toBe("notanemail");
  });
});
