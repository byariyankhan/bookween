"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MembershipList } from "@/components/memberships/membership-list";
import { MembershipNote, MembershipStat } from "@/components/memberships/membership-parts";
// currency.ts, not earnings.ts. Both export a `formatUsdCents`, and they
// deliberately differ: the ledger always shows two decimals ("$10.00"),
// a membership price trims a whole dollar ("$10"). These are prices, and
// the reader's own list beside them says "$10/mo".
import { formatUsdCents } from "@/lib/currency";
import { membershipRowMeta } from "@/lib/memberships";
import { MobileMonetizationShell } from "@/components/monetization/mobile-monetization-shell";

type Member = {
  id: string;
  status: "active" | "canceled";
  priceUsdCents: number;
  startedAt: string;
  currentPeriodEnd: string | null;
  canceledAt: string | null;
  readerName: string;
  readerImage: string | null;
  readerCode: string | null;
};

type Payload = {
  members: Member[];
  stats: { activeCount: number; priceUsdCents: number | null; monthlyRecurringUsdCents: number };
};

// 08.06 Members List — Writer (608:2). It lives with the other membership
// screens, not under monetization/, because it is a membership screen that
// happens to be reached from the earnings section — the shell and the
// publisher gate around it are the only monetization parts. Three stats, the list, the
// single-price note, and the way into 08.07.
//
// The list is real and, today, empty for everyone: readers cannot pay yet
// because no payment provider has been chosen. The empty state says exactly
// that instead of "no members yet", which would read as a failure of the
// writer's work rather than a part of the product that does not exist.
//
// Rows, stats and the note are the same components the reader's own
// membership list uses — one membership looks like one membership from
// either side of it.
export function MembersList() {
  const [data, setData] = useState<Payload | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/monetization/members");
      if (!response.ok) return;
      setData((await response.json()) as Payload);
    })();
  }, []);

  const stats = data?.stats;

  return (
    <MobileMonetizationShell backHref="/monetization" title="Memberships" className="pb-16">
      <div className="px-4 pt-4 md:px-0 md:pt-0">
        <p className="text-[13px] text-text-muted">See who supports your writing</p>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <MembershipStat
            label="Active members"
            value={stats ? String(stats.activeCount) : "—"}
          />
          <MembershipStat
            label="Membership price"
            value={stats?.priceUsdCents != null ? `${formatUsdCents(stats.priceUsdCents)}/mo` : "—"}
          />
          {/* The sum of what active members actually pay, not the current
              price times the head count — each membership captured its own
              price when it started, and raising the price must not rewrite
              what an existing member already agreed to. */}
          <MembershipStat
            label="Monthly recurring"
            value={stats ? formatUsdCents(stats.monthlyRecurringUsdCents) : "—"}
          />
        </div>
        <p className="mt-2 text-[10px] text-text-muted">
          One monthly membership price applies to every active member.
        </p>

        <h2 className="mt-6 text-[11px] font-bold uppercase tracking-wide text-text-muted">
          Members
        </h2>

        {!data ? (
          <p className="mt-3 rounded-card border border-border bg-card px-4 py-6 text-[13px] text-text-muted">
            Loading…
          </p>
        ) : data.members.length === 0 ? (
          <p className="mt-3 rounded-card border border-border bg-card px-4 py-6 text-[13px] leading-5 text-text-muted">
            No members yet. Readers cannot join a membership until Bookween finishes setting up
            payments — your price is saved and the card shows on your profile in the meantime.
          </p>
        ) : (
          <MembershipList
            emptyMessage="No members under that filter."
            items={data.members.map((member) => ({
              id: member.id,
              href: member.readerCode ? `/id/${member.readerCode}` : null,
              name: member.readerName,
              image: member.readerImage,
              // A member is a reader. Drawing a writer badge here would
              // claim a credential the row says nothing about.
              badgeSlug: null,
              // One price applies to every member and is already in the
              // stat row above; repeating it on each row is noise.
              priceUsdCents: null,
              meta: membershipRowMeta(member),
              status: member.status,
            }))}
          />
        )}

        <div className="mt-4">
          <MembershipNote
            title="Single membership price"
            body="Members cannot choose a lower or higher price. Extra support, if it is added later, stays separate from the membership fee."
          />
        </div>

        {/* /me — the membership price is a card on the writer's own
            profile, not in Edit Profile. */}
        <Link
          href="/me"
          className="mt-5 flex h-11 w-full items-center justify-center rounded-control bg-accent text-[13px] font-bold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Membership settings
        </Link>
        <p className="mt-3 text-center text-[10px] text-text-muted">
          {stats?.priceUsdCents != null
            ? `Current price: ${formatUsdCents(stats.priceUsdCents)}/month for all active members.`
            : "No membership price set yet."}
        </p>
      </div>
    </MobileMonetizationShell>
  );
}
