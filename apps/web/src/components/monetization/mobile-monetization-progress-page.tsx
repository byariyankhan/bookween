"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BellIcon } from "@/components/ui/icons";
import { MobileMonetizationShell } from "./mobile-monetization-shell";
import { useMonetizationStatus, useMonetizationSummary } from "./use-monetization-summary";

// Step 2 of the founder's monetization flow (2026-08-26 revision, per the
// mobile-monetization-progress frame): this screen exists ONLY for a
// writer with a PENDING application. Apply lives solely on the apply
// screen now — once submitted, the writer lands here permanently:
// "Application Submitted / Under Review" plus their live progress toward
// the real thresholds. There is no second apply: the admin queue's live
// Ready/Below badge surfaces the application for review automatically
// the moment both bars fill. A writer with no application is routed back
// to the apply screen; approved writers and non-writers go to
// /monetization. Nothing renders until the status is known so no wrong
// state flashes mid-redirect.
export function MobileMonetizationProgressPage() {
  const router = useRouter();
  const summary = useMonetizationSummary();
  const status = useMonetizationStatus();

  useEffect(() => {
    if (!status) return;
    if (status.monetized || !status.isWriter) router.replace("/monetization");
    else if (status.applicationStatus !== "pending") router.replace("/monetization/apply");
  }, [router, status]);

  function bar(current: number, target: number) {
    const percent = target > 0 ? Math.min(100, (current / target) * 100) : 0;
    return { percent: `${percent.toFixed(1)}%`, width: `${percent.toFixed(1)}%` };
  }

  const progress = summary
    ? [
        {
          label: "Followers",
          current: summary.followerCount.toLocaleString(),
          target: summary.minFollowers.toLocaleString(),
          ...bar(summary.followerCount, summary.minFollowers),
        },
        {
          label: "Qualified Views",
          current: summary.qualifiedViewsTotal.toLocaleString(),
          target: summary.minQualifiedViews.toLocaleString(),
          ...bar(summary.qualifiedViewsTotal, summary.minQualifiedViews),
        },
      ]
    : [];

  if (!status || status.monetized || !status.isWriter || status.applicationStatus !== "pending") {
    return <MobileMonetizationShell backHref="/" className="pb-10">{null}</MobileMonetizationShell>;
  }

  return (
    <MobileMonetizationShell backHref="/" className="pb-10">
      <div className="px-4 pt-6 md:px-0 md:pt-0">
        <section className="rounded-[16px] border border-border bg-surface px-5 py-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-gold/15 px-3 py-1 text-[11px] font-semibold text-gold">
            <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
            Under Review
          </span>
          <h2 className="mt-4 text-[19px] font-bold text-text">Application Submitted</h2>
          <p className="mt-1 text-[13px] leading-[18px] text-text-muted">
            Your application is in the review queue. Our team reviews it manually once both
            thresholds below are met — you don&apos;t need to apply again.
          </p>
        </section>

        <section className="mt-6">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Your progress</h3>
          <div className="mt-3 overflow-hidden rounded-[16px] border border-border bg-surface px-4">
            {progress.length > 0 ? (
              progress.map((item, index) => (
                <div key={item.label} className={index === 0 ? "border-b border-border py-4" : "py-4"}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-semibold text-text">{item.label}</p>
                    <p className="text-sm font-semibold text-text">
                      {item.current} <span className="font-normal text-text-muted">/ {item.target}</span>
                    </p>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-pill bg-canvas">
                    <div className="h-full rounded-pill bg-accent" style={{ width: item.width }} />
                  </div>
                  <p className="mt-2 text-right text-[11px] font-medium text-accent">{item.percent} Complete</p>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-text-muted">Loading your progress…</p>
            )}
          </div>
        </section>

        <section className="mt-6 flex gap-3 rounded-[16px] border border-border px-4 py-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/[0.12] text-accent" aria-hidden="true">
            <BellIcon className="size-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-text">Stay Tuned</h3>
            <p className="mt-1 text-xs leading-4 text-text-muted">
              You&apos;ll be notified the moment your application is decided. Keep writing and
              sharing to fill both bars faster — these are your real, live numbers.
            </p>
          </div>
        </section>
      </div>
    </MobileMonetizationShell>
  );
}
