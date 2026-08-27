import type { Metadata } from "next";
import { RewardsRoute } from "@/components/monetization/rewards-route";

export const metadata: Metadata = {
  title: "Bookween Rewards | bookween",
  description: "How Bookween rewards writing that creates meaningful reading.",
};

export default function BookweenRewardsPage() {
  return <RewardsRoute />;
}
