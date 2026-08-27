"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatUsdCents } from "@/lib/earnings";
import { formatShortDate } from "@/lib/feed-format";
import { MobileMonetizationShell } from "./mobile-monetization-shell";

type WithdrawalRow = {
  id: string;
  amountUsdCents: number;
  status: string;
  requestedAt: string;
};

// 09.06 Withdrawal Submitted — Success State (596:31). The confirmation. It reads the request back from the
// server rather than trusting what the previous screen had in state: this
// is the writer's receipt, and it should show what was actually recorded.
export function WithdrawalRequested({ payoutWindowLabel }: { payoutWindowLabel: string }) {
  const [latest, setLatest] = useState<WithdrawalRow | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/monetization/withdrawals");
      if (!response.ok) return;
      const body = (await response.json()) as { requests: WithdrawalRow[] };
      setLatest(body.requests[0] ?? null);
    })();
  }, []);

  return (
    <MobileMonetizationShell backHref="/monetization" title="Withdrawal" className="pb-28">
      <div className="px-4 pt-8 md:px-0 md:pt-0">
        <div className="flex flex-col items-center text-center">
          <span
            aria-hidden="true"
            className="flex size-16 items-center justify-center rounded-full bg-accent text-2xl text-accent-contrast"
          >
            ✓
          </span>
          <h2 className="mt-5 text-2xl font-extrabold text-text">Withdrawal requested</h2>
          <p className="mt-2 max-w-[320px] text-sm leading-5 text-text-muted">
            Your request is recorded and the amount is reserved from your Available balance.
          </p>
        </div>

        <section className="mt-8 rounded-[14px] border border-border bg-canvas px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.8px] text-text-muted">
            Pending review
          </p>
          <p className="mt-1 text-[29px] font-extrabold leading-9 text-text">
            {latest ? formatUsdCents(latest.amountUsdCents) : "—"}
          </p>
          <p className="text-[11px] text-text-muted">Requested amount</p>
          <hr className="my-3 border-border" />
          <Row
            label="Request date"
            value={latest ? formatShortDate(new Date(latest.requestedAt)) : "—"}
          />
          <Row label="Payout window" value={payoutWindowLabel} />
        </section>

        <section className="mt-4 rounded-[12px] border border-border bg-chrome px-4 py-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.7px] text-text-muted">
            What happens next
          </p>
          <ol className="mt-3 space-y-2 text-xs leading-4 text-text">
            <li>1 &nbsp;Bookween reviews the payout request.</li>
            <li>2 &nbsp;Approved payouts enter the monthly payout window.</li>
            <li>3 &nbsp;You&apos;re notified when the payout is sent.</li>
          </ol>
        </section>

        <p className="mt-4 text-[11px] leading-4 text-text-muted">
          If a request is rejected or fails, the reserved amount returns to Available balance.
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-canvas px-4 py-3 md:static md:mt-8 md:border-0 md:bg-transparent md:px-0">
        <Link
          href="/monetization"
          className="flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-bold text-accent-contrast md:max-w-[343px]"
        >
          Back to earnings
        </Link>
      </div>
    </MobileMonetizationShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1 text-xs">
      <span className="text-text-muted">{label}</span>
      <span className="font-semibold text-text">{value}</span>
    </div>
  );
}
