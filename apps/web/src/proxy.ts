import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/server/admin-auth";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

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
  "/onboarding/interests",
  "/onboarding/language",
  "/onboarding/location",
  "/reset-password",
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

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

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
    return NextResponse.redirect(new URL("/admin/verification", request.url));
  }

  if (request.nextUrl.pathname.startsWith("/admin")) {
    // Once ADMIN_HOST_ONLY is set (after the dashboard subdomain's
    // DNS + TLS are live), the main domain stops serving /admin entirely
    // — same anonymous-looking 404, even for admins. Until then both
    // hosts work, so flipping the env var is the whole cutover.
    if (!isDashboardHost && process.env.ADMIN_HOST_ONLY === "1") {
      return new NextResponse("Not found", { status: 404 });
    }
    // The dashboard's own login page — the one /admin path that must be
    // reachable WITHOUT an admin session (it's where you get one).
    if (request.nextUrl.pathname === "/admin/login") {
      return NextResponse.next();
    }
    const admin = await requireAdminSession(request);
    if (!admin.ok) {
      // On the dedicated dashboard host, an unauthenticated visitor is
      // sent to the dashboard's login; on the main domain the stealth 404
      // stands — the admin area shouldn't be discoverable there.
      if (isDashboardHost) {
        return NextResponse.redirect(new URL("/admin/login", request.url));
      }
      return new NextResponse("Not found", { status: 404 });
    }
    return NextResponse.next();
  }

  const session = await auth.api.getSession({ headers: request.headers });

  // Suspension, enforced site-wide. Sign-in is already blocked at the
  // session-creation hook (auth.ts) and suspending deletes existing
  // sessions, so this is defence in depth rather than the only barrier —
  // but it's what guarantees a session that somehow survives can't keep
  // browsing. Read fresh from the DB so reinstating is immediate.
  if (session) {
    const account = await db
      .selectFrom("user")
      .select("status")
      .where("id", "=", session.user.id)
      .executeTakeFirst();
    if (account?.status === "suspended") {
      return NextResponse.redirect(new URL("/suspended", request.url));
    }
  }

  if (session && !session.user.emailVerified) {
    return NextResponse.redirect(new URL("/verify-email", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"],
};
