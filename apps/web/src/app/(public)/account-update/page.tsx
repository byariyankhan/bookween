import type { Metadata } from "next";
import { AccountUpdateApproved } from "@/components/verification/account-update-approved";

export const metadata: Metadata = {
  title: "Verification Approved",
  description: "Your Bookween author verification has been approved.",
};

export default function AccountUpdatePage() {
  return <AccountUpdateApproved />;
}
