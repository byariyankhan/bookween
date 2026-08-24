import type { Metadata } from "next";
import { MobileWithdrawBankDetailsPage } from "@/components/monetization/mobile-withdraw-bank-details-page";

export const metadata: Metadata = {
  title: "Withdraw Funds | bookween",
  description: "Add bank details to withdraw Bookween earnings.",
};

export default function WithdrawFundsPage() {
  return <MobileWithdrawBankDetailsPage />;
}
