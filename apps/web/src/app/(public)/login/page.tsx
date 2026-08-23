import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = {
  title: "Login",
  description: "Login to bookween.",
};

export default function LoginPage() {
  return <AuthPage mode="login" />;
}
