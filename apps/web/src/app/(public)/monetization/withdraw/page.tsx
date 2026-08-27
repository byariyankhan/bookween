import type { Metadata } from "next";
import { WithdrawRoute } from "@/components/monetization/withdraw-route";

export const metadata: Metadata = {
  title: "Withdraw Funds | bookween",
  description: "Request a withdrawal from your Bookween earnings balance.",
};

export default function WithdrawFundsPage() {
  return <WithdrawRoute />;
}
