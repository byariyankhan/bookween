"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export type MonetizationSummaryData = {
  qualifiedViewsTotal: number;
  qualifiedViewsThisMonth: number;
  rawViewsTotal: number;
  publishedArticles: number;
  followerCount: number;
  earningsTotalUsd: number;
  earningsThisMonthUsd: number;
  minFollowers: number;
  minQualifiedViews: number;
};

// One fetch of the caller's own real monetization numbers, shared by every
// monetization screen (overview, eligibility, progress, withdraw) so they
// all show the same figures from the same endpoint.
export function useMonetizationSummary() {
  const [data, setData] = useState<MonetizationSummaryData | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/monetization/summary")
      .then((response) => (response.ok ? (response.json() as Promise<MonetizationSummaryData>) : null))
      .then((summary) => {
        if (!cancelled && summary) setData(summary);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return data;
}

export function isEligibleSummary(summary: MonetizationSummaryData): boolean {
  return (
    summary.followerCount >= summary.minFollowers &&
    summary.qualifiedViewsTotal >= summary.minQualifiedViews
  );
}

// The founder's flow rule: the earnings dashboard (and everything past
// it, e.g. withdraw) is reachable only after both eligibility thresholds
// are met — until then every path lands back on the progress screen with
// its locked Apply button. This is UX routing over real API numbers; the
// money-adjacent mutations (turning membership on, withdrawing) are
// independently gated server-side.
export function useRequireMonetizationEligible(summary: MonetizationSummaryData | null) {
  const router = useRouter();

  useEffect(() => {
    if (summary && !isEligibleSummary(summary)) {
      router.replace("/monetization/progress");
    }
  }, [router, summary]);
}
