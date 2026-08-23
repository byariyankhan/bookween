"use client";

import Link from "next/link";
import { EyeIcon, HeartIcon, OpenBookIcon } from "@/components/ui/icons";
import { MobileMonetizationShell } from "./mobile-monetization-shell";

const metrics = [
  { label: "Views", value: "0", icon: EyeIcon },
  { label: "Reads", value: "0", icon: OpenBookIcon },
  { label: "Tips", value: "$0.00", icon: HeartIcon },
];

export function MobileMonetizationPage() {
  return (
    <MobileMonetizationShell backHref="/" status="Coming soon" className="pb-24">
      <div className="px-4 pt-5">
        <section className="rounded-[16px] border border-border bg-surface px-5 py-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Estimated revenue</p>
          <p className="mt-1 text-[36px] font-bold leading-tight tracking-normal text-text">$0.00</p>
          <div className="mt-5">
            <p className="text-xs text-text-muted">This month</p>
            <p className="mt-0.5 text-[15px] font-semibold text-text">$0.00</p>
          </div>
        </section>

        <p className="mt-6 text-xs text-text-muted">Minimum payout: $100.00</p>

        <section className="mt-6">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Performance metrics</h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {metrics.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-card bg-surface px-3 py-3">
                <div className="flex items-center justify-between gap-1 text-xs text-text-muted">
                  <span>{label}</span>
                  <Icon className="size-4" aria-hidden="true" />
                </div>
                <p className="mt-1 text-[19px] font-semibold leading-6 text-text">{value}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">Payout history</h2>
            <span className="text-xs text-text-muted">See all</span>
          </div>
          <div className="mt-3 rounded-[16px] bg-surface px-4 py-6 text-center">
            <p className="text-sm font-medium text-text">No payouts yet</p>
            <p className="mt-1 text-xs leading-4 text-text-muted">Your completed payouts will appear here.</p>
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
