import type { Metadata } from "next";
import { VerifyAuthorSubmitted } from "@/components/profile/verify-author-submitted";

export const metadata: Metadata = {
  title: "Application Submitted",
  description: "Your Bookween author verification application is under review.",
};

export default function VerifyAuthorSubmittedPage() {
  return <VerifyAuthorSubmitted />;
}
