import type { Metadata } from "next";
import { WithdrawRequestedRoute } from "@/components/monetization/withdraw-requested-route";

export const metadata: Metadata = {
  title: "Withdrawal requested | bookween",
  description: "Your withdrawal request has been recorded.",
};

export default function WithdrawalRequestedPage() {
  return <WithdrawRequestedRoute />;
}
