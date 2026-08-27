"use client";

import Link from "next/link";
import { useState } from "react";
import { MobileMonetizationShell } from "./mobile-monetization-shell";

// 09.01 Monetization Overview — Writer (591:2). The one-time
// introduction. Shown the first time a verified
// publisher opens Monetization and never again — "Continue to Earnings"
// records that it was seen, and every later visit opens the dashboard.
//
// Its job is to answer the question the old model created: writers were
// told they needed 1,000 followers and 400,000 views, and the first thing
// this screen has to say is that no such milestone exists any more.
export function MonetizationIntro({
  minWithdrawalLabel,
  payoutWindowLabel,
  onContinue,
}: {
  minWithdrawalLabel: string;
  payoutWindowLabel: string;
  // Told to the router, which decides which screen renders. It is NOT
  // router.refresh(): which screen shows is decided from the payload
  // useEarnings fetched on the client, and refresh() re-renders server
  // components without touching that. The button appeared dead for exactly
  // that reason — the POST landed, the screen did not move, and only a
  // reload showed the dashboard.
  onContinue: () => void;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function continueToEarnings() {
    setIsSubmitting(true);
    // Recorded server-side, then the dashboard. The writer goes through
    // whether or not the call succeeded — being shown the introduction
    // twice is a far smaller failure than being stuck behind it — so this
    // is awaited for the record, not gated on.
    await fetch("/api/monetization/intro", { method: "POST" }).catch(() => {});
    onContinue();
  }

  return (
    <MobileMonetizationShell backHref="/settings" className="pb-28">
      <div className="px-4 pt-5 md:px-0 md:pt-0">
        <span className="inline-flex items-center gap-2 rounded-pill bg-surface px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-accent-bright">
          <span className="size-[7px] rounded-full bg-accent-bright" aria-hidden="true" />
          Verified Publisher
        </span>

        <h2 className="mt-4 text-[27px] font-extrabold leading-8 text-text">
          Welcome to Bookween Monetization
        </h2>
        <p className="mt-3 text-sm leading-5 text-text-muted">
          As a verified publisher, you can earn in two different ways. There is no follower
          or article-view milestone to unlock monetization.
        </p>

        <p className="mt-7 text-xs font-bold uppercase tracking-[1px] text-text-muted">
          How you can earn
        </p>

        <EarningCard
          glyph="M"
          title="Memberships"
          badge="Available now"
          body="Set your own monthly price. Readers who join support your work directly."
          actionLabel="Set up Memberships"
          // /me, not /settings/profile: the membership price is a card on
          // the writer's own profile, and that settings page has never had
          // it. This link went to a page with nothing to set.
          href="/me"
        />
        <EarningCard
          glyph="★"
          title="Bookween Rewards"
          badge="Quality based"
          body="Bookween may reward original writing that creates meaningful reading. No public follower/view formula."
          actionLabel="Explore Rewards"
          href="/monetization/rewards"
        />

        <section className="mt-4 rounded-[14px] border border-border bg-chrome px-3 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.7px] text-text-muted">
            Payout basics
          </p>
          <ul className="mt-2 space-y-1.5 text-xs leading-4 text-text">
            <li>All earnings go to your Bookween balance.</li>
            <li>Minimum withdrawal: {minWithdrawalLabel} available balance</li>
            <li>Payout window: {payoutWindowLabel}</li>
          </ul>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-canvas px-4 py-3 md:static md:mt-8 md:border-0 md:bg-transparent md:px-0">
        <button
          type="button"
          onClick={continueToEarnings}
          disabled={isSubmitting}
          className="h-12 w-full rounded-pill bg-accent text-sm font-bold text-accent-contrast disabled:opacity-60 md:max-w-[343px]"
        >
          Continue to Earnings
        </button>
      </div>
    </MobileMonetizationShell>
  );
}

function EarningCard({
  glyph,
  title,
  badge,
  body,
  actionLabel,
  href,
}: {
  glyph: string;
  title: string;
  badge: string;
  body: string;
  actionLabel: string;
  href: string;
}) {
  return (
    <section className="mt-4 rounded-[14px] border border-border bg-canvas px-4 py-4">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-surface text-[19px] font-bold text-accent-bright"
        >
          {glyph}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-text">{title}</h3>
            <span className="rounded-pill bg-surface px-2 py-1 text-[11px] font-semibold uppercase text-accent-bright">
              {badge}
            </span>
          </div>
          <p className="mt-2 text-xs leading-[17px] text-text-muted">{body}</p>
        </div>
      </div>
      <hr className="my-3 border-border" />
      <Link href={href} className="text-xs font-semibold text-accent-bright hover:underline">
        {actionLabel} →
      </Link>
    </section>
  );
}
