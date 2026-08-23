import type { Metadata } from "next";
import { MobileMonetizationProgressPage } from "@/components/monetization/mobile-monetization-progress-page";

export const metadata: Metadata = {
  title: "Monetization Progress | bookween",
  description: "Track Bookween monetization eligibility progress.",
};

export default function MonetizationProgressPage() {
  return <MobileMonetizationProgressPage />;
}
