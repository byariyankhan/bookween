import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { MobileAuthArtwork } from "@/components/auth/mobile-auth-artwork";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a Bookween password reset link.",
};

export default function ForgotPasswordPage() {
  return (
    <main className="relative flex min-h-screen items-center overflow-hidden rounded-[32px] bg-canvas px-6 py-14 text-text lg:justify-center lg:rounded-none">
      <MobileAuthArtwork />
      <ForgotPasswordForm />
    </main>
  );
}
