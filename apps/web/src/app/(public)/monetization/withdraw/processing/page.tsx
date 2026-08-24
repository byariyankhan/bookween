import type { Metadata } from "next";
import { MobileWithdrawalProcessingPage } from "@/components/monetization/mobile-withdrawal-processing-page";

export const metadata: Metadata = {
  title: "Withdrawal Processing | bookween",
  description: "Check the status of your Bookween withdrawal request.",
};

export default function WithdrawalProcessingPage() {
  return <MobileWithdrawalProcessingPage />;
}
