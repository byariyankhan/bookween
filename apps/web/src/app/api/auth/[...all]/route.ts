import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS, type RateLimitPolicy } from "@/server/rate-limit";

const handlers = toNextJsHandler(auth);

// Better-Auth owns every credential endpoint behind this one catch-all, so
// this is the single place where signup, sign-in, OTP sending and password
// reset can be throttled at all. Before this they had no limit whatsoever: a
// script could create accounts, guess passwords, or make us send verification
// mail as fast as the network allowed.
//
// The policy is chosen from the PATH only. The body is deliberately never
// read here — consuming the request stream would leave Better-Auth with an
// empty body, and the path already says which operation this is.
function policyForPath(pathname: string): RateLimitPolicy {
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
  return RATE_LIMITS.authOther;
}

// Counted per IP, never per session: the requests worth limiting here are the
// ones made by someone who does not have an account yet (or is trying to get
// into someone else's).
export async function POST(request: Request) {
  const limited = await enforceRateLimit(request, policyForPath(new URL(request.url).pathname));
  if (limited) return limited;
  return handlers.POST(request);
}

// GET under /api/auth is session reading, which the app does on nearly every
// page — held to the generous catch-all budget so a busy real visitor can
// never trip it, while an unauthenticated flood still hits a ceiling.
export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, RATE_LIMITS.authOther);
  if (limited) return limited;
  return handlers.GET(request);
}
