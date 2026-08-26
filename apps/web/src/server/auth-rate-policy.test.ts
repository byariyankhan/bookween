import { describe, expect, it } from "vitest";
import { policyForPath } from "@/server/auth-rate-policy";
import { RATE_LIMITS } from "@/server/rate-limit";

// Better-Auth owns every credential endpoint behind one catch-all, so this
// mapping is the only thing deciding which budget a given operation gets.
// The policy is chosen from the PATH alone — reading the body would leave
// Better-Auth an empty stream — which makes a wrong or missing pattern a
// silent downgrade to the generous catch-all budget.
describe("policyForPath", () => {
  it("puts account creation on the signup budget", () => {
    expect(policyForPath("/api/auth/sign-up/email")).toBe(RATE_LIMITS.signUp);
  });

  it("puts password guessing on the sign-in budget", () => {
    expect(policyForPath("/api/auth/sign-in/email")).toBe(RATE_LIMITS.signIn);
  });

  it("puts every send-a-code path on the email budget", () => {
    // These cost real money and land in an inbox the caller names.
    expect(policyForPath("/api/auth/email-otp/send-verification-otp")).toBe(RATE_LIMITS.emailCode);
    expect(policyForPath("/api/auth/send-verification-email")).toBe(RATE_LIMITS.emailCode);
    expect(policyForPath("/api/auth/change-email")).toBe(RATE_LIMITS.emailCode);
  });

  it("puts password reset on its own budget", () => {
    // Better-Auth spells it "forget"; the other spelling is covered too so a
    // future rename cannot silently drop the limit.
    expect(policyForPath("/api/auth/forget-password")).toBe(RATE_LIMITS.passwordReset);
    expect(policyForPath("/api/auth/forgot-password")).toBe(RATE_LIMITS.passwordReset);
  });

  it("is case-insensitive, so an odd-cased path cannot dodge a limit", () => {
    expect(policyForPath("/API/AUTH/SIGN-UP/EMAIL")).toBe(RATE_LIMITS.signUp);
  });

  it("falls back to the browsing budget for ordinary session reads", () => {
    expect(policyForPath("/api/auth/get-session")).toBe(RATE_LIMITS.authOther);
    expect(policyForPath("/api/auth/sign-out")).toBe(RATE_LIMITS.authOther);
  });
});
