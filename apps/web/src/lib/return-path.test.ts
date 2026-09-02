import { describe, expect, it } from "vitest";
import { safeReturnPath, withReturnPath } from "./return-path";

describe("safeReturnPath", () => {
  it("accepts an ordinary in-app path", () => {
    expect(safeReturnPath("/article/slow-reading")).toBe("/article/slow-reading");
  });

  it("refuses an absolute URL", () => {
    expect(safeReturnPath("https://evil.example/x")).toBeNull();
  });

  it("refuses a protocol-relative URL", () => {
    // The one a naive startsWith("/") check waves through — the browser
    // reads //evil.example as a host, not a path.
    expect(safeReturnPath("//evil.example/x")).toBeNull();
  });

  it("refuses backslash variants browsers may normalise to //", () => {
    expect(safeReturnPath("/\\evil.example")).toBeNull();
    expect(safeReturnPath("/a\\b")).toBeNull();
  });

  it("refuses empty and missing values", () => {
    expect(safeReturnPath("")).toBeNull();
    expect(safeReturnPath(undefined)).toBeNull();
    expect(safeReturnPath(null)).toBeNull();
  });
});

describe("withReturnPath", () => {
  it("encodes the destination", () => {
    expect(withReturnPath("/memberships/x/pay", "/article/a b")).toBe(
      "/memberships/x/pay?next=%2Farticle%2Fa%20b",
    );
  });

  it("leaves the href alone when there is nowhere to return to", () => {
    expect(withReturnPath("/memberships/x/pay", null)).toBe("/memberships/x/pay");
  });
});
