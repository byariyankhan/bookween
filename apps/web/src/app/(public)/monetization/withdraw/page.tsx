import type { Metadata } from "next";
import { WithdrawScreen } from "@/components/monetization/monetization-screens";

export const metadata: Metadata = {
  title: "Withdraw Funds | bookween",
  description: "Request a withdrawal from your Bookween earnings balance.",
};

// 09.05 Withdrawal Request.
export default function WithdrawFundsPage() {
  return <WithdrawScreen />;
}
