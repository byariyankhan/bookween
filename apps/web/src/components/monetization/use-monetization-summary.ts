"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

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

export type MonetizationStatusData = {
  isWriter: boolean;
  monetized: boolean;
  applicationStatus: "pending" | "approved" | "rejected" | null;
};

// The caller's real monetization state (GET /api/monetization/status) —
// what routes the /monetization surfaces: non-writers get the locked
// popup, un-monetized writers the apply/progress flow, and only
// staff-approved (monetized) writers the earnings dashboard.
export function useMonetizationStatus() {
  const [data, setData] = useState<MonetizationStatusData | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/monetization/status")
      .then((response) => (response.ok ? (response.json() as Promise<MonetizationStatusData>) : null))
      .then((status) => {
        if (!cancelled && status) setData(status);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return data;
}

// The founder's flow rule: the earnings dashboard (and everything past
// it, e.g. withdraw) opens only after staff manually approve the
// writer's monetization application — until then every path lands back
// on the apply/progress flow. This is UX routing over real API state;
// the money-adjacent mutations (membership on, future payouts) are
// independently gated server-side on `profile.monetizedAt`.
export function useRequireMonetized(status: MonetizationStatusData | null) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!status || status.monetized) return;
    const target = !status.isWriter
      ? "/monetization" // /monetization itself renders the non-writer popup
      : status.applicationStatus === "pending"
        ? "/monetization/progress"
        : "/monetization/apply";
    if (target !== pathname) router.replace(target);
  }, [pathname, router, status]);
}
