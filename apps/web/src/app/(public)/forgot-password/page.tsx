import type { Metadata } from "next";
import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { MobileAuthArtwork } from "@/components/auth/mobile-auth-artwork";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a Bookween password reset link.",
};

// Desktop: the same editorial split as login/signup (Figma
// desktop-forgot-password, 269:127). Mobile keeps its own card.
export default function ForgotPasswordPage() {
  return (
    <main className="min-h-screen bg-[#050912] text-text lg:grid lg:grid-cols-[minmax(0,680px)_minmax(0,1fr)] lg:bg-canvas">
      <AuthBrandPanel className="hidden lg:block" mode="forgot" />
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden rounded-[32px] bg-canvas px-6 py-14 lg:rounded-none lg:border-l lg:border-border lg:px-20">
        <MobileAuthArtwork />
        <div className="relative z-10 w-full lg:max-w-[460px]">
          <ForgotPasswordForm />
        </div>
      </div>
    </main>
  );
}
