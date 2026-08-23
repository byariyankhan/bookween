import type { Metadata } from "next";
import { AccountRejectedPopup } from "@/components/profile/account-rejected-popup";

export const metadata: Metadata = {
  title: "Verification Rejected",
  description: "Your Bookween author verification application needs more information.",
};

export default function AccountRejectedPage() {
  return <AccountRejectedPopup />;
}
