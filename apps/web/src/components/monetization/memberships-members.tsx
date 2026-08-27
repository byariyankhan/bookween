"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatUsdCents } from "@/lib/earnings";
import { formatShortDate } from "@/lib/feed-format";
import { MobileMonetizationShell } from "./mobile-monetization-shell";

type Member = {
  id: string;
  status: "active" | "canceled";
  priceUsdCents: number;
  startedAt: string;
  currentPeriodEnd: string | null;
  canceledAt: string | null;
  readerName: string;
  readerCode: string | null;
};

type Payload = {
  members: Member[];
  stats: { activeCount: number; priceUsdCents: number | null; monthlyRecurringUsdCents: number };
};

// Who supports this writer (Figma 608:2).
//
// The list is real and, today, empty for everyone: readers cannot pay yet
// because no payment provider has been chosen. The empty state says exactly
// that instead of "no members yet", which would read as a failure of the
// writer's work rather than a part of the product that does not exist.
export function MembershipsMembers() {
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
        <p className="text-sm text-text-muted">See who supports your writing</p>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <Stat label="Active members" value={stats ? String(stats.activeCount) : "—"} />
          <Stat
            label="Membership price"
            value={stats?.priceUsdCents != null ? `${formatUsdCents(stats.priceUsdCents)}/mo` : "—"}
          />
          <Stat
            label="Monthly recurring"
            value={stats ? formatUsdCents(stats.monthlyRecurringUsdCents) : "—"}
          />
        </div>
        <p className="mt-2 text-[11px] text-text-muted">
          One monthly membership price applies to every active member.
        </p>

        <p className="mt-6 text-xs font-bold uppercase tracking-[1px] text-text-muted">Members</p>
        <section className="mt-3 rounded-[12px] border border-border bg-canvas">
          {!data ? (
            <p className="px-4 py-6 text-xs text-text-muted">Loading…</p>
          ) : data.members.length === 0 ? (
            <p className="px-4 py-6 text-xs leading-5 text-text-muted">
              No members yet. Readers cannot join a membership until Bookween finishes setting
              up payments — your price is saved and the card shows on your profile in the
              meantime.
            </p>
          ) : (
            <ul>
              {data.members.map((member, index) => (
                <li
                  key={member.id}
                  className={index > 0 ? "border-t border-border px-4 py-3" : "px-4 py-3"}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text">
                        {member.readerCode ? (
                          <Link href={`/id/${member.readerCode}`} className="hover:underline">
                            {member.readerName}
                          </Link>
                        ) : (
                          member.readerName
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] text-text-muted">
                        {member.status === "active"
                          ? `Started ${formatShortDate(new Date(member.startedAt))}`
                          : `Canceled${member.canceledAt ? ` ${formatShortDate(new Date(member.canceledAt))}` : ""}`}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-pill px-2 py-1 text-[10px] font-semibold uppercase ${
                        member.status === "active"
                          ? "bg-surface text-accent-bright"
                          : "bg-surface text-text-muted"
                      }`}
                    >
                      {member.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* /me — the membership price is a card on the writer's own
            profile, not in Edit Profile. */}
        <Link
          href="/me"
          className="mt-6 flex h-12 w-full items-center justify-center rounded-pill bg-accent text-sm font-bold text-accent-contrast md:max-w-[343px]"
        >
          Membership settings
        </Link>
      </div>
    </MobileMonetizationShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[12px] border border-border bg-canvas px-3 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">{label}</p>
      <p className="mt-2 text-lg font-extrabold text-text">{value}</p>
    </div>
  );
}
