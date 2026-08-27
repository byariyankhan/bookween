"use client";

import { useCallback, useEffect, useState } from "react";
import type { EarningsEntryKind } from "@/server/db/schema";

export type LedgerEntry = {
  id: string;
  // Taken from the schema rather than restated. This union was hand-copied
  // once, and when a fifth kind was added the copy stayed at four — so the
  // label map below it still typechecked while a real row would have
  // rendered its label as undefined. A type-only import erases at build
  // time and pulls no server code into the client bundle.
  kind: EarningsEntryKind;
  amountUsdCents: number;
  description: string;
  createdAt: string;
  isPending: boolean;
};

export type EarningsPayload = {
  access: {
    isVerifiedPublisher: boolean;
    hasSeenIntro: boolean;
    joinedRewards: boolean;
    membershipPriceUsdCents: number | null;
  };
  balance?: {
    availableUsdCents: number;
    pendingUsdCents: number;
    paidOutUsdCents: number;
    reservedUsdCents: number;
  };
  month?: {
    membershipsUsdCents: number;
    rewardsUsdCents: number;
    adjustmentsUsdCents: number;
  };
  ledger?: LedgerEntry[];
  minWithdrawalUsdCents?: number;
  payoutWindowLabel?: string;
};

// One fetch for every monetization screen.
//
// The request lives outside the hook so the mount effect can set state in a
// promise callback rather than by calling something that sets state itself.
// The lint rule that forces this is right: an effect body that reaches
// setState synchronously cascades renders, and the shape reads the same
// whether the callee awaits or not.
async function fetchEarnings(): Promise<EarningsPayload | null> {
  const response = await fetch("/api/monetization/summary");
  if (!response.ok) return null;
  return (await response.json()) as EarningsPayload;
}

export function useEarnings() {
  const [data, setData] = useState<EarningsPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchEarnings()
      .then((payload) => {
        if (cancelled) return;
        if (payload) setData(payload);
        setIsLoading(false);
      })
      .catch(() => {
        if (!cancelled) setIsLoading(false);
      });
    // A screen unmounted mid-request (a fast back-tap) must not set state
    // afterwards.
    return () => {
      cancelled = true;
    };
  }, []);

  // For after a withdrawal: the balance behind the screen has changed, and
  // showing money that is now reserved would be worse than a moment's wait.
  const reload = useCallback(async () => {
    const payload = await fetchEarnings();
    if (payload) setData(payload);
  }, []);

  return { data, isLoading, reload };
}
