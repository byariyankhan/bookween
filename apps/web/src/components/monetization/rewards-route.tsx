"use client";

import { BookweenRewards } from "./bookween-rewards";
import { NonPublisherGate } from "./non-publisher-gate";
import { useEarnings } from "./use-earnings";

export function RewardsRoute() {
  const { data, isLoading } = useEarnings();
  if (isLoading || !data) {
    return <main className="mobile-page-no-nav-offset min-h-screen bg-canvas" />;
  }
  if (!data.access.isVerifiedPublisher) return <NonPublisherGate />;
  return <BookweenRewards joined={data.access.joinedRewards} />;
}
