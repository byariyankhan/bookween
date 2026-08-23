import type { Metadata } from "next";
import { Suspense } from "react";
import { MobileAuthArtwork } from "@/components/auth/mobile-auth-artwork";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Set a new Bookween password.",
};

export default function ResetPasswordPage() {
  return (
    <main className="relative flex min-h-screen items-center overflow-hidden rounded-[32px] bg-canvas px-6 py-14 text-text lg:justify-center lg:rounded-none">
      <MobileAuthArtwork />
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
