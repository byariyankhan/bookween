import type { Metadata } from "next";
import { VerifyAuthorPending } from "@/components/verification/verify-author-pending";

export const metadata: Metadata = {
  title: "Verification Pending",
  description: "Your Bookween author verification application is under review.",
};

export default function VerifyAuthorPendingPage() {
  return <VerifyAuthorPending />;
}
