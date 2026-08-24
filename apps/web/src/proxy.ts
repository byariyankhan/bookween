import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireStaffSession } from "@/server/admin-auth";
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

export async function proxy(request: NextRequest) {
  if (EXEMPT_PATHS.has(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  // Layer 1 of 3 for the staff-only verification dashboard (see
  // admin-auth.ts's `requireStaffSession` for the other two — the page
  // itself and every /api/admin/* route independently re-check the same
  // thing, so this layer being bypassed or misconfigured is never the only
  // thing standing between a non-staff visitor and real data). A plain 404
  // status, not a redirect to /login — a non-staff visitor shouldn't be
  // able to tell this route exists at all.
  if (request.nextUrl.pathname.startsWith("/admin")) {
    const staff = await requireStaffSession(request);
    if (!staff.ok) {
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
