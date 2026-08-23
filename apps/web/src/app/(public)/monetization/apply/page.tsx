import type { Metadata } from "next";
import { MobileMonetizationApplyPage } from "@/components/monetization/mobile-monetization-apply-page";

export const metadata: Metadata = {
  title: "Apply for Monetization | bookween",
  description: "Review Bookween monetization eligibility.",
};

export default function MonetizationApplyPage() {
  return <MobileMonetizationApplyPage />;
}
