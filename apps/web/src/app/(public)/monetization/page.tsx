import type { Metadata } from "next";
import { MobileMonetizationPage } from "@/components/monetization/mobile-monetization-page";

export const metadata: Metadata = {
  title: "Monetization | bookween",
  description: "View Bookween monetization and payout information.",
};

export default function MonetizationPage() {
  return <MobileMonetizationPage />;
}
