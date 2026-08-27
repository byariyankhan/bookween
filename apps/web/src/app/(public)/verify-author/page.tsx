import type { Metadata } from "next";
import { VerifyAuthorApplication } from "@/components/verification/verify-author-application";

export const metadata: Metadata = {
  title: "Apply for Verification",
  description: "Apply to become a verified Bookween author.",
};

export default function VerifyAuthorPage() {
  return <VerifyAuthorApplication />;
}
