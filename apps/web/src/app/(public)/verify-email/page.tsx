import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
import { auth } from "@/server/auth";

// Where `proxy.ts` sends every signed-in-but-unverified session, regardless
// of what page they were actually trying to reach — verification has no
// "skip" anymore, so this is the only place left to clear it. Reachable
// directly too (e.g. someone closes the tab mid-signup and comes back
// later, losing the in-memory "verify" stage AuthForm shows right after
// submitting) — this route reads the real session instead of relying on
// that state existing.
//
// No layout of its own: AuthShell is the page frame for every screen in
// Figma's 01 — Authentication, this one included.
export default async function VerifyEmailPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  if (session.user.emailVerified) {
    redirect("/");
  }

  return <EmailOtpForm email={session.user.email} />;
}
