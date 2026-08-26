import { RATE_LIMITS, type RateLimitPolicy } from "@/server/rate-limit";

// Better-Auth owns every credential endpoint behind this one catch-all, so
// this is the single place where signup, sign-in, OTP sending and password
// reset can be throttled at all. Before this they had no limit whatsoever: a
// script could create accounts, guess passwords, or make us send verification
// mail as fast as the network allowed.
//
// The policy is chosen from the PATH only. The body is deliberately never
// read here — consuming the request stream would leave Better-Auth with an
// empty body, and the path already says which operation this is.
export function policyForPath(pathname: string): RateLimitPolicy {
  const path = pathname.toLowerCase();
  if (path.includes("/sign-up")) return RATE_LIMITS.signUp;
  if (path.includes("/sign-in")) return RATE_LIMITS.signIn;
  // Both the plugin's OTP sender and the core verification-mail resend: each
  // call is a real charge and lands in whatever inbox the caller names.
  if (path.includes("send-verification-otp") || path.includes("send-verification-email")) {
    return RATE_LIMITS.emailCode;
  }
  if (path.includes("forget-password") || path.includes("forgot-password")) {
    return RATE_LIMITS.passwordReset;
  }
  // Asking to change the account's email sends real mail — first to the
  // current address, then to a caller-named one. Same budget as the other
  // send-an-email endpoints rather than the generous browsing one.
  if (path.includes("/change-email")) return RATE_LIMITS.emailCode;
  return RATE_LIMITS.authOther;
}
