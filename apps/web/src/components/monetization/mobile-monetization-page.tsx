"use client";

import Link from "next/link";
import { EyeIcon, OpenBookIcon, PencilIcon } from "@/components/ui/icons";
import { formatBdt } from "@/lib/earnings";
import { MobileMonetizationShell } from "./mobile-monetization-shell";
import { useMonetizationSummary } from "./use-monetization-summary";

// Real earnings, computed from real qualified views at the founder's rate
// (৳10 per 1,000 qualified views — src/lib/earnings.ts, updatable there).
// Payouts/withdrawals remain honestly unavailable until a payment provider
// exists; the numbers themselves are real.
export function MobileMonetizationPage() {
  const summary = useMonetizationSummary();

  const metrics = [
    { label: "Qualified Views", value: summary ? summary.qualifiedViewsTotal.toLocaleString() : "—", icon: OpenBookIcon },
    { label: "Total Views", value: summary ? summary.rawViewsTotal.toLocaleString() : "—", icon: EyeIcon },
    { label: "Articles", value: summary ? summary.publishedArticles.toLocaleString() : "—", icon: PencilIcon },
  ];

  return (
    <MobileMonetizationShell backHref="/" status="Payouts soon" className="pb-24">
      <div className="px-4 pt-5">
        <section className="rounded-[16px] border border-border bg-surface px-5 py-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Estimated revenue</p>
          <p className="mt-1 text-[36px] font-bold leading-tight tracking-normal text-text">
            {summary ? formatBdt(summary.earningsTotalBdt) : "—"}
          </p>
          <div className="mt-5">
            <p className="text-xs text-text-muted">This month</p>
            <p className="mt-0.5 text-[15px] font-semibold text-text">
              {summary ? formatBdt(summary.earningsThisMonthBdt) : "—"}
            </p>
          </div>
        </section>

        <p className="mt-4 text-xs leading-4 text-text-muted">
          {summary ? `Rate: ৳${summary.ratePer1000Bdt} per 1,000 qualified views. ` : ""}
          A qualified view is one signed-in reader per article — your own views of your own
          articles never count, and the same reader counts once no matter how many times they
          revisit. Only you can see these numbers.
        </p>

        <section className="mt-6">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Performance metrics</h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {metrics.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-card bg-surface px-3 py-3">
                <div className="flex items-center justify-between gap-1 text-xs text-text-muted">
                  <span>{label}</span>
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                </div>
                <p className="mt-1 text-[19px] font-semibold leading-6 text-text">{value}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Payout history</h2>
          <div className="mt-3 rounded-[16px] bg-surface px-4 py-6 text-center">
            <p className="text-sm font-medium text-text">No payouts yet</p>
            <p className="mt-1 text-xs leading-4 text-text-muted">
              Withdrawals aren&apos;t available yet — your earnings keep accumulating and will be
              withdrawable once payouts launch.
            </p>
          </div>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-canvas px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
        <Link
          href="/monetization/apply"
          className="flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          View Eligibility
        </Link>
      </div>
    </MobileMonetizationShell>
  );
}
