"use client";

import Link from "next/link";
import { ClockIcon } from "@/components/ui/icons";
import { MobileMonetizationShell } from "./mobile-monetization-shell";
import { useMonetizationStatus, useRequireMonetized } from "./use-monetization-summary";

export function MobileWithdrawalProcessingPage() {
  useRequireMonetized(useMonetizationStatus());
  return (
    <MobileMonetizationShell backHref="/monetization/withdraw" title="Withdrawal" className="flex min-h-[100dvh] flex-col">
      <div className="flex flex-1 flex-col px-6 pt-9 md:mx-auto md:max-w-[560px] md:px-0 md:pt-2">
        <section className="text-center">
          <span className="mx-auto flex size-24 items-center justify-center rounded-full border-2 border-accent text-text">
            <span className="flex size-[60px] items-center justify-center rounded-full bg-accent/[0.12]">
              <ClockIcon className="size-7" strokeWidth={1.8} aria-hidden="true" />
            </span>
          </span>
          <h2 className="mt-8 text-[21px] font-bold leading-7 text-text">Withdrawal Processing</h2>
          <p className="mx-auto mt-3 max-w-[295px] text-[13px] leading-5 text-text-muted">
            Your withdrawal request has been submitted. Funds will be transferred to your account within 7-14 business days.
          </p>
        </section>

        <section className="mt-8 rounded-card border border-border bg-surface px-5 py-4 text-center">
          <p className="text-[12px] leading-[18px] text-text-muted">
            If you don&apos;t receive the payment within the expected timeframe, please contact our support team.
          </p>
        </section>

        <Link
          href="/help"
          className="mt-8 flex h-11 w-full items-center justify-center rounded-pill border border-text-muted text-[13px] font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          Contact Support
        </Link>
      </div>

      <div className="border-t border-border bg-canvas px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
        <Link
          href="/monetization"
          className="flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          Back to Monetization
        </Link>
      </div>
    </MobileMonetizationShell>
  );
}
