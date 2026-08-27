"use client";

import { NonPublisherGate } from "./non-publisher-gate";
import { useEarnings } from "./use-earnings";
import { WithdrawalRequest } from "./withdrawal-request";

export function WithdrawRoute() {
  const { data, isLoading } = useEarnings();
  if (isLoading || !data) {
    return <main className="mobile-page-no-nav-offset min-h-screen bg-canvas" />;
  }
  if (!data.access.isVerifiedPublisher) return <NonPublisherGate />;
  return <WithdrawalRequest data={data} />;
}
