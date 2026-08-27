import type { Metadata } from "next";
import { PasswordResetFlow } from "@/components/auth/password-reset-flow";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Set a new Bookween password.",
};

// The whole reset lives on one route now (Figma 01.04-01.08). It used to be
// two — this page mailed a link, and /reset-password consumed the token in
// its URL. With a code instead of a link there is no token to carry between
// routes, and deliberately so: see the note in password-reset-flow.tsx.
export default function ForgotPasswordPage() {
  return <PasswordResetFlow />;
}
