"use client";

import { useEarnings } from "./use-earnings";
import { WithdrawalRequested } from "./withdrawal-requested";

export function WithdrawRequestedRoute() {
  const { data, isLoading } = useEarnings();
  if (isLoading || !data) {
    return <main className="mobile-page-no-nav-offset min-h-screen bg-canvas" />;
  }
  return <WithdrawalRequested payoutWindowLabel={data.payoutWindowLabel ?? ""} />;
}
