"use client";

import { useRouter } from "next/navigation";
import { BellIcon, ShieldCheckIcon } from "@/components/ui/icons";
import { MobileMonetizationShell } from "./mobile-monetization-shell";
import { isEligibleSummary, useMonetizationSummary } from "./use-monetization-summary";

// Real progress toward the real thresholds (src/lib/earnings.ts). The
// founder's flow rule: this screen is the wall — Apply stays locked until
// BOTH thresholds are met, and only then does the earnings dashboard
// open (the dashboard itself routes back here for anyone ineligible).
export function MobileMonetizationProgressPage() {
  const router = useRouter();
  const summary = useMonetizationSummary();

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

  const isEligible = summary !== null && isEligibleSummary(summary);

  return (
    <MobileMonetizationShell backHref="/monetization/apply" className="pb-10">
      <div className="px-4 pt-6">
        <section className="rounded-[16px] border border-border bg-surface px-5 py-5 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-gold/15 px-3 py-1 text-[11px] font-semibold text-gold">
            <span className="size-1.5 rounded-full bg-gold" aria-hidden="true" />
            {isEligible ? "Thresholds Met" : "Building Eligibility"}
          </span>
          <h2 className="mt-4 text-[19px] font-bold text-text">
            {isEligible ? "You've Reached the Thresholds" : "Your Path to Monetization"}
          </h2>
          <p className="mt-1 text-[13px] leading-[18px] text-text-muted">
            {isEligible
              ? "You meet the eligibility thresholds — you can now apply and open your earnings dashboard."
              : "Keep publishing and growing your audience — this tracks your real progress toward the partner thresholds."}
          </p>
        </section>

        <div className="mt-4 flex gap-3 rounded-card border border-border bg-surface px-3 py-3 text-left">
          <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="text-xs leading-4 text-text-muted">
            These are your real, live numbers. Apply unlocks automatically the moment both
            thresholds are met.
          </p>
        </div>

        <section className="mt-6">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Your progress</h3>
          <div className="mt-6 overflow-hidden rounded-[16px] border border-border bg-surface px-4">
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
            <h3 className="text-sm font-semibold text-text">
              {isEligible ? "You're Ready" : "Stay Tuned"}
            </h3>
            <p className="mt-1 text-xs leading-4 text-text-muted">
              {isEligible
                ? "Both thresholds met — hit Apply below to open your earnings dashboard."
                : "Keep writing and sharing to grow your followers and qualified views — Apply unlocks once both bars fill up."}
            </p>
          </div>
        </section>

        <button
          type="button"
          disabled={!isEligible}
          onClick={() => {
            if (isEligible) router.push("/monetization");
          }}
          title={isEligible ? undefined : "Meet both thresholds to apply"}
          className="mt-6 flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          Apply
        </button>
      </div>
    </MobileMonetizationShell>
  );
}
