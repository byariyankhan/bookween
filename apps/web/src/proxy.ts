import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/server/auth";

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

  const session = await auth.api.getSession({ headers: request.headers });
  if (session && !session.user.emailVerified) {
    return NextResponse.redirect(new URL("/verify-email", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)"],
};
