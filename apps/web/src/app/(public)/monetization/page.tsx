import type { Metadata } from "next";
import { MonetizationRouter } from "@/components/monetization/monetization-router";

export const metadata: Metadata = {
  title: "Monetization | bookween",
  description: "Memberships, Bookween Rewards and your earnings balance.",
};

export default function MonetizationPage() {
  return <MonetizationRouter />;
}
