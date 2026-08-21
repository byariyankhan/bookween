import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";
import { EmailOtpForm } from "@/components/auth/email-otp-form";
import { auth } from "@/server/auth";

// Where `proxy.ts` sends every signed-in-but-unverified session, regardless
// of what page they were actually trying to reach — verification has no
// "skip" anymore, so this is the only place left to clear it. Reachable
// directly too (e.g. someone closes the tab mid-signup and comes back
// later, losing the in-memory "verify" stage AuthForm shows right after
// submitting) — this route reads the real session instead of relying on
// that state existing.
export default async function VerifyEmailPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  if (session.user.emailVerified) {
    redirect("/");
  }

  return (
    <main className="min-h-screen bg-canvas text-text lg:grid lg:grid-cols-2">
      <AuthBrandPanel className="hidden lg:block" />
      <div className="flex min-h-screen items-center justify-center bg-canvas px-5 py-16 sm:px-10 lg:border-l lg:border-border">
        <EmailOtpForm email={session.user.email} />
      </div>
    </main>
  );
}
