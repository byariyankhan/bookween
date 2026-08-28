"use client";

import Link from "next/link";
import { formatSignedUsdCents, formatUsdCents } from "@/lib/earnings";
import { formatShortDate } from "@/lib/feed-format";
import { MobileMonetizationShell } from "./mobile-monetization-shell";
import type { EarningsPayload, LedgerEntry } from "./use-earnings";

// 09.03 Earnings Dashboard — Writer (595:2).
//
// Every number here is a sum over the ledger. The line at the bottom saying
// so is not decoration: under the model this replaced, a balance was
// recomputed from view counts on every load and could change retroactively,
// and a writer had no way to ask where a number came from.
export function EarningsDashboard({ data }: { data: EarningsPayload }) {
  const balance = data.balance;
  const month = data.month;
  const ledger = data.ledger ?? [];
  const minimum = data.minWithdrawalUsdCents ?? 0;
  const canWithdraw = (balance?.availableUsdCents ?? 0) >= minimum;

  return (
    <MobileMonetizationShell backHref="/settings" title="Earnings" status="Verified Publisher" className="pb-28">
      <div className="px-4 pt-4 md:px-0 md:pt-0">
        <section className="rounded-card border border-border bg-canvas px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.8px] text-text-muted">
            Available balance
          </p>
          <p className="mt-1 text-[34px] font-extrabold leading-none text-text">
            {formatUsdCents(balance?.availableUsdCents ?? 0)}
          </p>
          <p className="mt-2 text-[11px] font-medium text-text-muted">
            Minimum payout: {formatUsdCents(minimum)} available balance
          </p>
          <hr className="my-3 border-border" />
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-[11px] text-text-muted">
            <span>
              Pending{" "}
              <strong className="ml-1 text-sm font-bold text-text">
                {formatUsdCents(balance?.pendingUsdCents ?? 0)}
              </strong>
            </span>
            <span>
              Paid out{" "}
              <strong className="ml-1 text-sm font-bold text-text">
                {formatUsdCents(balance?.paidOutUsdCents ?? 0)}
              </strong>
            </span>
          </div>
          {/* Only when there is something reserved. A zero line here would
              raise a question that has no answer for most writers. */}
          {balance && balance.reservedUsdCents > 0 ? (
            <p className="mt-2 text-[11px] text-text-muted">
              {formatUsdCents(balance.reservedUsdCents)} is reserved by a withdrawal you have
              already requested.
            </p>
          ) : null}
        </section>

        <p className="mt-6 text-xs font-bold uppercase tracking-[1px] text-text-muted">This month</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <MonthCard
            glyph="M"
            label="Memberships"
            amount={month?.membershipsUsdCents ?? 0}
            href="/monetization/members"
          />
          <MonthCard glyph="★" label="Bookween Rewards" amount={month?.rewardsUsdCents ?? 0} />
        </div>

        <div className="mt-3 flex items-center justify-between rounded-control border border-border bg-chrome px-3 py-3 text-xs">
          <span className="font-medium text-text-muted">Adjustments</span>
          <span className="font-bold text-text">{formatUsdCents(month?.adjustmentsUsdCents ?? 0)}</span>
        </div>

        <p className="mt-6 text-xs font-bold uppercase tracking-[1px] text-text-muted">
          Recent activity
        </p>
        <section className="mt-3 rounded-card border border-border bg-canvas">
          {ledger.length === 0 ? (
            <p className="px-4 py-6 text-xs text-text-muted">
              Nothing yet. Membership payments and rewards appear here as they happen.
            </p>
          ) : (
            <ul>
              {ledger.map((entry, index) => (
                <li
                  key={entry.id}
                  className={index > 0 ? "border-t border-border px-4 py-3" : "px-4 py-3"}
                >
                  <ActivityRow entry={entry} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="mt-4 text-[11px] leading-[15px] text-text-muted">
          Balance is calculated from your earnings ledger, including payments, rewards, refunds
          and adjustments.
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-canvas px-4 py-3 md:static md:mt-8 md:border-0 md:bg-transparent md:px-0">
        {canWithdraw ? (
          <Link
            href="/monetization/withdraw"
            className="flex h-12 w-full items-center justify-center rounded-control bg-accent text-sm font-bold text-accent-contrast md:max-w-[343px]"
          >
            Withdraw funds
          </Link>
        ) : (
          // Disabled with the reason, rather than hidden: a writer who
          // cannot withdraw needs to know how much more it takes.
          <div className="md:max-w-[343px]">
            <button
              type="button"
              disabled
              className="h-12 w-full rounded-control bg-accent text-sm font-bold text-accent-contrast opacity-50"
            >
              Withdraw funds
            </button>
            <p className="mt-2 text-center text-[11px] text-text-muted">
              Available {formatUsdCents(balance?.availableUsdCents ?? 0)} of the{" "}
              {formatUsdCents(minimum)} minimum.
            </p>
          </div>
        )}
      </div>
    </MobileMonetizationShell>
  );
}

// `href` makes the card the way into the screen behind it. Memberships has
// one — the list of who is paying — and Rewards does not, because a reward
// is an admin decision with nothing further for the writer to open.
function MonthCard({
  glyph,
  label,
  amount,
  href,
}: {
  glyph: string;
  label: string;
  amount: number;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-control bg-chrome text-xs font-extrabold text-accent-bright"
        >
          {glyph}
        </span>
        <span className="text-xs font-semibold text-text-muted">{label}</span>
      </div>
      <p className="mt-3 text-[22px] font-extrabold text-text">{formatUsdCents(amount)}</p>
    </>
  );

  const className = "block rounded-card border border-border bg-canvas px-3 py-3";

  // A link, not an onClick on a section: it has to open in a new tab, be
  // reachable by keyboard, and read as a link to a screen reader.
  if (href) {
    return (
      <Link href={href} className={`${className} hover:bg-white/[0.04]`}>
        {body}
        <span className="mt-1 block text-[11px] font-semibold text-accent-bright">
          See members →
        </span>
      </Link>
    );
  }

  return <section className={className}>{body}</section>;
}

const KIND_LABEL: Record<LedgerEntry["kind"], string> = {
  membership_payment: "Membership payment",
  reward: "Bookween Reward",
  refund: "Membership refund",
  adjustment: "Adjustment",
  withdrawal: "Withdrawal paid",
};

function ActivityRow({ entry }: { entry: LedgerEntry }) {
  const isPositive = entry.amountUsdCents >= 0;
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-text">{KIND_LABEL[entry.kind]}</p>
        <p className="mt-1 text-[11px] text-text-muted">
          {entry.description} · {formatShortDate(new Date(entry.createdAt))}
          {entry.isPending ? " · pending" : ""}
        </p>
      </div>
      <p
        className={`shrink-0 text-[13px] font-bold ${isPositive ? "text-accent-bright" : "text-text-muted"}`}
      >
        {formatSignedUsdCents(entry.amountUsdCents)}
      </p>
    </div>
  );
}
