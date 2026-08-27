import { describe, expect, it } from "vitest";
import { applyBoxInput, formatCountdown, normalizeOtp, OTP_LENGTH } from "./auth-otp";

describe("otp input normalisation", () => {
  it("keeps digits and drops everything else", () => {
    expect(normalizeOtp("12a3-4 5")).toBe("12345");
    expect(normalizeOtp("abc")).toBe("");
  });

  it("never accepts more than a full code, however it arrives", () => {
    expect(normalizeOtp("12345678901")).toHaveLength(OTP_LENGTH);
    // The realistic paste: a code copied with the sentence around it.
    expect(normalizeOtp("Your code is 5803124, it expires soon")).toBe("5803124");
  });
});

describe("resend countdown", () => {
  it("pads both halves, so 59 seconds is not 0:59", () => {
    expect(formatCountdown(59)).toBe("00:59");
    expect(formatCountdown(60)).toBe("01:00");
    expect(formatCountdown(5)).toBe("00:05");
  });

  it("floors at zero rather than counting backwards past it", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(-3)).toBe("00:00");
  });
});

// The subtle one. These boxes carry no maxLength so autofill can drop a
// whole code into the first of them; the price is that a filled box reports
// both its old digit and the new one, and writing that through would set two
// boxes from a single keystroke.
describe("typing into one code box", () => {
  it("replaces the digit when the caret was after it", () => {
    expect(applyBoxInput("5", "58")).toBe("8");
  });

  it("replaces it when the caret was before it", () => {
    expect(applyBoxInput("5", "85")).toBe("8");
  });

  it("handles retyping the same digit, where both ends look alike", () => {
    expect(applyBoxInput("5", "55")).toBe("5");
  });

  it("passes a first digit straight through", () => {
    expect(applyBoxInput("", "8")).toBe("8");
  });

  it("lets a whole autofilled code through an empty box", () => {
    expect(applyBoxInput("", "5803124")).toBe("5803124");
  });

  it("ignores a cleared box", () => {
    expect(applyBoxInput("5", "")).toBe("");
  });
});
