import type { Metadata } from "next";
import { AccountUpdatePopup } from "@/components/profile/account-update-popup";

export const metadata: Metadata = {
  title: "Verification Approved",
  description: "Your Bookween author verification has been approved.",
};

export default function AccountUpdatePage() {
  return <AccountUpdatePopup />;
}
