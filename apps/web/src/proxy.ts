import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { auth } from "@/server/auth";
import { contentSecurityPolicy } from "@/lib/csp";
import { db } from "@/server/db/client";
import { firstMissingStep, ONBOARDING_PATHS, stepPath } from "@/lib/onboarding";
import { isPublicApiPath } from "@/lib/public-api-routes";

// Verification has no "skip" anymore (see AuthForm/EmailOtpForm) — this is
// what actually makes that mean something. Better-Auth grants a full,
// usable session the moment `/sign-up/email` succeeds, before the OTP is
// ever entered, so removing the skip *button* alone wouldn't have stopped
// anyone from just closing that dialog, refreshing, or navigating away —
// the session works either way unless something checks `emailVerified` on
// every subsequent request. This is that check, site-wide, in the one
// place a per-page check couldn't be forgotten on a new route.
const EXEMPT_PATHS = new Set([
  "/login",
  "/signup",
  "/verify-email",
  "/suspended",
  "/forgot-password",
  "/reset-password",
  // The onboarding steps are NOT here. They used to be, which is exactly
  // how they became optional: an exempt path returns before any check runs,
  // so the pages were reachable and equally skippable. They are handled
  // below instead — reachable while an answer is missing, and closed once
  // every answer is in.
]);

// Logged-OUT-only pages: an already-signed-in (and verified) user landing
// here should go straight home, not be shown a login/signup form for an
// account they're already in. Kept distinct from EXEMPT_PATHS because the
// other exempt paths (verify-email, onboarding, suspended) are ones a
// signed-in user legitimately needs to reach.
// reset-password is deliberately NOT here — a reset link can be opened
// while signed in on another tab, so it must stay reachable (it's covered
// by EXEMPT_PATHS, which never redirects).
const GUEST_ONLY_PATHS = new Set(["/login", "/signup", "/forgot-password"]);

// Every response for the admin dashboard — page, redirect, or stealth 404 —
// carries these, so the answer never depends on which branch produced it:
// - X-Robots-Tag: the dashboard must never be indexed by search engines,
//   whatever host or path variant a crawler arrives on (robots.txt on the
//   dashboard host additionally refuses crawling outright — see
//   src/app/robots.txt/route.ts).
// - Cache-Control no-store: moderation data must never land in a shared or
//   browser cache; a logout must leave nothing re-viewable via Back.
// - frame-ancestors / X-Frame-Options: no site may embed the dashboard in an
//   iframe (clickjacking an admin's session).
// - Referrer-Policy: admin pages link out to public bookween.com profiles and
//   articles in new tabs — the dashboard's URLs must not leak in referrers.
// - HSTS: next.config.ts's site-wide baseline already sends it on every
//   rendered page (includeSubDomains covers the dashboard host), but those
//   config headers do NOT apply to responses the middleware terminates
//   itself (redirects, the stealth 404s) — so the same value is set here
//   too, keeping every dashboard response pinned. Same string as the
//   config's on purpose: a middleware-set header REPLACES the config one on
//   rendered pages, so a weaker value here would silently downgrade it.
//
// X-Frame-Options DENY and Referrer-Policy no-referrer deliberately override
// the site-wide SAMEORIGIN / strict-origin-when-cross-origin baseline — the
// dashboard warrants the strictest setting of both.
function hardenAdminResponse(response: NextResponse, isDashboardHost: boolean): NextResponse {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Frame-Options", "DENY");
  // The FULL site policy, not just frame-ancestors: this set() replaces
  // next.config.ts's CSP on rendered admin pages, so carrying only the
  // frame rule here would silently strip script-src and the rest from the
  // dashboard — the one host that deserves them most.
  response.headers.set(
    "Content-Security-Policy",
    contentSecurityPolicy({
      frameAncestors: "'none'",
      isDev: process.env.NODE_ENV !== "production",
    }),
  );
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Content-Type-Options", "nosniff");
  if (isDashboardHost) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }
  return response;
}

// The verification gate for /api, which is a different shape from the page
// one below and must come before it.
//
// Three differences drive the separate branch:
//   * It answers with JSON, never a redirect. A fetch() follows a 302
//     silently and hands the caller an HTML login page parsed as JSON —
//     the client sees a syntax error instead of "you are not verified".
//   * It reads verification off the SESSION, not the database. The page
//     gate below already re-reads `user.status` per request because
//     suspension has to bite instantly; verification does not need that,
//     and this branch runs on every API call the app makes, so a second
//     query per request would be a real cost for no behavioural gain.
//   * It never demands a session. A route that is public, or that answers
//     401 itself, keeps doing exactly what it did — this only refuses a
//     session that is present AND known to be unverified, so no existing
//     caller changes behaviour.
//
// Suspension is deliberately not re-checked here: suspending deletes every
// session in the same transaction that sets the status, and auth.ts's
// session.create.before hook refuses to issue a new one, so a suspended
// account has no session to arrive with. The page gate's fresh read exists
// to catch REINSTATEMENT quickly, which an API caller does not need.
async function apiVerificationGate(request: NextRequest, pathname: string) {
  if (isPublicApiPath(pathname)) return NextResponse.next();

  const session = await auth.api.getSession({ headers: request.headers });
  if (session && !session.user.emailVerified) {
    return NextResponse.json(
      { error: "Verify your email address to use this feature." },
      { status: 403 },
    );
  }
  return NextResponse.next();
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    return apiVerificationGate(request, pathname);
  }

  if (GUEST_ONLY_PATHS.has(pathname)) {
    const session = await auth.api.getSession({ headers: request.headers });
    // Only a verified session is "already in" — an unverified one still
    // needs the verify step, so it's left on the auth page.
    if (session?.user.emailVerified) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  if (EXEMPT_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  // Layer 1 of 3 for the admin dashboard (see admin-auth.ts's
  // `requireAdminSession` for the other two — every admin page and every
  // /api/admin/* route independently re-check the same thing, so this
  // layer being bypassed or misconfigured is never the only thing standing
  // between an outsider and real data). Dashboard auth is its own
  // email/password system (adminUser/adminSession) — a site session,
  // whatever its role, does not count here.
  // The professional admin entry point is the dedicated subdomain
  // (dashboard.bookween.com). On that host, the root goes straight to
  // the admin area; nothing else on that host is meant to be browsed.
  const host = request.headers.get("host") ?? "";
  const isDashboardHost = host.split(":")[0].startsWith("dashboard.");
  if (isDashboardHost && !request.nextUrl.pathname.startsWith("/admin")) {
    return hardenAdminResponse(
      NextResponse.redirect(new URL("/admin/verification", request.url)),
      isDashboardHost,
    );
  }

  if (request.nextUrl.pathname.startsWith("/admin")) {
    // Once ADMIN_HOST_ONLY is set (after the dashboard subdomain's
    // DNS + TLS are live), the main domain stops serving /admin entirely
    // — same anonymous-looking 404, even for admins. Until then both
    // hosts work, so flipping the env var is the whole cutover.
    if (!isDashboardHost && process.env.ADMIN_HOST_ONLY === "1") {
      return hardenAdminResponse(new NextResponse("Not found", { status: 404 }), isDashboardHost);
    }
    // The dashboard's own login page — the one /admin path that must be
    // reachable WITHOUT an admin session (it's where you get one).
    if (request.nextUrl.pathname === "/admin/login") {
      return hardenAdminResponse(NextResponse.next(), isDashboardHost);
    }
    const admin = await requireAdminSession(request);
    if (!admin.ok) {
      // On the dedicated dashboard host, an unauthenticated visitor is
      // sent to the dashboard's login; on the main domain the stealth 404
      // stands — the admin area shouldn't be discoverable there.
      if (isDashboardHost) {
        return hardenAdminResponse(
          NextResponse.redirect(new URL("/admin/login", request.url)),
          isDashboardHost,
        );
      }
      return hardenAdminResponse(new NextResponse("Not found", { status: 404 }), isDashboardHost);
    }
    return hardenAdminResponse(NextResponse.next(), isDashboardHost);
  }

  const session = await auth.api.getSession({ headers: request.headers });

  // One read for both site-wide gates below, not one each: this runs on
  // every page request a signed-in reader makes, so the account's status
  // and their onboarding answers come back together.
  //
  // Read fresh rather than from the session, deliberately. Reinstating a
  // suspended account, or finishing onboarding, has to take effect on the
  // very next request — not whenever a cached session happens to refresh.
  const account = session
    ? await db
        .selectFrom("user")
        .leftJoin("profile", "profile.userId", "user.id")
        .select([
          "user.status",
          "profile.interests",
          "profile.languages",
          "profile.countryCode",
          "profile.regionCode",
        ])
        .where("user.id", "=", session.user.id)
        .executeTakeFirst()
    : undefined;

  // Suspension. Sign-in is already blocked at the session-creation hook
  // (auth.ts) and suspending deletes existing sessions, so this is defence
  // in depth rather than the only barrier — but it is what guarantees a
  // session that somehow survives cannot keep browsing.
  if (account?.status === "suspended") {
    return NextResponse.redirect(new URL("/suspended", request.url));
  }

  if (session && !session.user.emailVerified) {
    return NextResponse.redirect(new URL("/verify-email", request.url));
  }

  // Onboarding, enforced the same way verification is: not by hiding a skip
  // button, but by checking on every request. The founder's reason is that
  // the feed is built from these three answers, so an account without them
  // is one the site cannot serve — and leaving half way through has to
  // bring the reader back to where they stopped, not drop them into an
  // empty home page.
  //
  // Signed-in visitors only. A logged-out reader browses freely; there is
  // nobody to ask.
  if (session) {
    const missing = firstMissingStep({
      interests: account?.interests ?? null,
      languages: account?.languages ?? null,
      countryCode: account?.countryCode ?? null,
      regionCode: account?.regionCode ?? null,
    });
    const onAnOnboardingStep = ONBOARDING_PATHS.includes(pathname);

    if (missing) {
      const target = stepPath(missing);
      // Already on the right step, or on an earlier one they are allowed to
      // go back and change — leave them alone. Redirecting from any
      // onboarding page to `target` would make the back arrow useless.
      if (onAnOnboardingStep) return NextResponse.next();
      return NextResponse.redirect(new URL(target, request.url));
    }

    // Nothing missing: the steps are done, so they are no longer a place to
    // be. Settings is where these answers change afterwards.
    if (onAnOnboardingStep) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  // `api` is no longer excluded: the email-verification gate has to cover
  // route handlers too, or it only ever governed what a browser NAVIGATES
  // to and not what it can call (see apiVerificationGate). Everything else
  // in this negative lookahead is a static asset or a crawler file with no
  // session to check, and stays excluded so the middleware never runs for
  // them.
  //
  // `.well-known` is here because Android and Apple fetch those files with no
  // session and refuse a redirect — and on the dashboard host this middleware
  // 307s every path it sees. Excluded, each handler owns its own refusal of
  // that host, exactly as robots.txt, sitemap.xml, llms.txt and feed.xml
  // already do. `(/|$)` and not `/`: bare `/.well-known` would otherwise still
  // go through and still redirect.
  matcher: [
    "/((?!og/|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|llms.txt|feed.xml|\\.well-known(?:/|$)).*)",
  ],
};
