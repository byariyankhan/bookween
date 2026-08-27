import type { Metadata } from "next";
import { RewardsScreen } from "@/components/monetization/monetization-screens";

export const metadata: Metadata = {
  title: "Bookween Rewards | bookween",
  description: "How Bookween rewards writing that creates meaningful reading.",
};

// 09.02 / 09.02.01 — one component, two states off `joined`.
export default function BookweenRewardsPage() {
  return <RewardsScreen />;
}
