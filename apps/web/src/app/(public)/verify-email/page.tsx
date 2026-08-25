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
    <main className="min-h-screen bg-[#050912] text-text lg:grid lg:grid-cols-2">
      <AuthBrandPanel className="hidden lg:block" mode="verify" />
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden rounded-[32px] bg-canvas px-6 py-14 lg:rounded-none lg:border-l lg:border-border">
        <div className="relative z-10 w-full">
          <EmailOtpForm email={session.user.email} />
        </div>
      </div>
    </main>
  );
}
