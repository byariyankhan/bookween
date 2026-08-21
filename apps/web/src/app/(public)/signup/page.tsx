import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a bookween account.",
};

export default function SignUpPage() {
  return <AuthPage mode="signup" />;
}
