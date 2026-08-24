"use client";

import { useEffect, useState } from "react";

export type MonetizationSummaryData = {
  qualifiedViewsTotal: number;
  qualifiedViewsThisMonth: number;
  rawViewsTotal: number;
  publishedArticles: number;
  followerCount: number;
  earningsTotalBdt: number;
  earningsThisMonthBdt: number;
  ratePer1000Bdt: number;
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
