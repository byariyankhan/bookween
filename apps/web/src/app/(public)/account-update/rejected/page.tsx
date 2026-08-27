import type { Metadata } from "next";
import { AccountUpdateRejected } from "@/components/verification/account-update-rejected";

export const metadata: Metadata = {
  title: "Verification Rejected",
  description: "Your Bookween author verification application needs more information.",
};

export default function AccountRejectedPage() {
  return <AccountUpdateRejected />;
}
