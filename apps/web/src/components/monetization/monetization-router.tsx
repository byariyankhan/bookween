"use client";

import { useState } from "react";
import { EarningsDashboard } from "./earnings-dashboard";
import { MonetizationIntro } from "./monetization-intro";
import { NonPublisherGate } from "./non-publisher-gate";
import { formatUsdCents } from "@/lib/earnings";
import { useEarnings } from "./use-earnings";

// Which of the three monetization screens a visitor gets. The decision is
// the server's — access, and whether the introduction has been seen — so a
// writer cannot skip the introduction by guessing a URL, and a reader cannot
// see a balance by loading a page directly.
export function MonetizationRouter() {
  const { data, isLoading } = useEarnings();
  // Set when the writer finishes the introduction, so the dashboard appears
  // on the tap rather than on the next load. The server has the durable
  // answer (profile.monetizationIntroSeenAt); this only covers the gap
  // until the next fetch reads it back.
  const [introJustSeen, setIntroJustSeen] = useState(false);

  if (isLoading || !data) {
    return <main className="mobile-page-no-nav-offset min-h-screen bg-canvas" />;
  }

  if (!data.access.isVerifiedPublisher) return <NonPublisherGate />;

  if (!data.access.hasSeenIntro && !introJustSeen) {
    return (
      <MonetizationIntro
        minWithdrawalLabel={formatUsdCents(data.minWithdrawalUsdCents ?? 0)}
        payoutWindowLabel={data.payoutWindowLabel ?? ""}
        onContinue={() => setIntroJustSeen(true)}
      />
    );
  }

  return <EarningsDashboard data={data} />;
}
