// Which /api paths are reachable WITHOUT a verified email, and why.
//
// Mandatory email verification used to be enforced for page navigations
// only: proxy.ts's matcher excluded `api`, so the site-wide check that
// makes verification mean anything never ran for a fetch(). Better-Auth
// grants a full, usable session the moment `/sign-up/email` succeeds —
// before the OTP is ever entered — so an account opened on an address
// nobody owns could not browse, but could still comment, open DMs, file
// reports, follow, react and upload by calling the routes directly. The
// gate now runs for /api too (see proxy.ts); this is the list of paths it
// deliberately lets through, each for a stated reason.
//
// Prefix entries end in "/" and match a whole segment, so "/api/auth" only
// ever matches "/api/auth/..." — never a route that merely starts with
// those letters, like a future "/api/authors".
const PUBLIC_API_PREFIXES = [
  // Better-Auth's own endpoints. This is where verification HAPPENS
  // (sendVerificationOtp / verifyEmail / signIn / signUp / forgetPassword,
  // all via authClient), so gating it on being verified would make
  // verifying impossible — the account could never get out of the state
  // the gate is checking for.
  "/api/auth/",
  // Provider callbacks, not browsers. Paddle has no session to be verified;
  // what gates it is the HMAC signature over the raw body, checked before
  // the payload is parsed (see api/webhooks/paddle/route.ts).
  "/api/webhooks/",
  // The twelve written policies, as data. They are public PAGES — a reader
  // can open the Terms before they have an account, and an unverified one
  // must be able to read the rules they are being held to while they sit
  // behind the verification gate. Same text a crawler gets from /terms.
  "/api/v1/policies/",
  // The dashboard's API runs on its OWN auth system entirely
  // (adminUser/adminSession, server/admin-auth.ts) — a site session has no
  // standing there, verified or not, and every one of these routes calls
  // requireAdminSession itself. Letting the site-session gate speak here
  // would only ever produce a wrong answer: it would refuse a staff member
  // who happens to also hold an unverified reader account, while doing
  // nothing at all to an attacker, who has no site session to check.
  "/api/admin/",
] as const;

// Exact paths: public reads whose data is already visible on the public
// site to a signed-out visitor, so a session's verification state cannot
// make them more or less sensitive than they already are.
const PUBLIC_API_PATHS = new Set([
  // Category/topic pickers — the same names rendered on public article
  // cards and hub pages.
  "/api/taxonomy",
  // The apply form's dropdown; every field is public explainer copy.
  "/api/verification/categories",
  // Country/region options for the onboarding location step.
  "/api/geo/countries",
  "/api/geo/regions",
  // Liveness, polled from outside the VPS. Exempt for a stronger reason
  // than the others: the gate reads a session, and a health check that
  // needs Better-Auth to answer cannot report on an app whose auth tables
  // are the thing that is broken. It must depend on as little as possible.
  "/api/health",
]);

export function isPublicApiPath(pathname: string): boolean {
  if (PUBLIC_API_PATHS.has(pathname)) return true;
  return PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}
