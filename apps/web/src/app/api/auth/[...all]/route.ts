import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/auth";
import { policyForPath } from "@/server/auth-rate-policy";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

const handlers = toNextJsHandler(auth);

// The path-to-policy mapping lives in @/server/auth-rate-policy rather than
// here: a route file may only export route handlers, so exporting it from
// this module — which is what makes it testable — fails the build's type
// check outright.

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
