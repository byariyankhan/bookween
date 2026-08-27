"use client";

import { useState } from "react";
import { MembershipRow } from "@/components/memberships/membership-row";

export type MembershipListItem = {
  id: string;
  href: string | null;
  name: string;
  image: string | null;
  badgeSlug: string | null;
  priceUsdCents: number | null;
  meta: string;
  status: "active" | "canceled";
};

const FILTERS = ["all", "active", "canceled"] as const;
type Filter = (typeof FILTERS)[number];

// The list plus the frames' filter (631:19, 608:21). It is drawn as a
// dropdown; three pills say the same thing without a menu to open, and the
// counts are small enough that every option stays on one row.
//
// A filter that hides nothing is worse than none, so an option that would
// select an empty list is disabled rather than offered.
export function MembershipList({
  items,
  emptyMessage,
}: {
  items: MembershipListItem[];
  emptyMessage: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const visible = filter === "all" ? items : items.filter((item) => item.status === filter);

  return (
    <>
      <div className="mt-3 flex gap-1.5">
        {FILTERS.map((option) => {
          const count =
            option === "all" ? items.length : items.filter((item) => item.status === option).length;
          return (
            <button
              key={option}
              type="button"
              disabled={count === 0}
              onClick={() => setFilter(option)}
              className={`h-[30px] rounded-pill border px-3 text-[10px] font-semibold capitalize transition-colors focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 ${
                filter === option
                  ? "border-accent bg-accent/12 text-accent-soft"
                  : "border-border bg-card text-text-muted hover:text-text"
              }`}
            >
              {option} · {count}
            </button>
          );
        })}
      </div>

      <ul className="mt-3 flex flex-col gap-2">
        {visible.map((item) => (
          <MembershipRow
            key={item.id}
            href={item.href}
            name={item.name}
            image={item.image}
            badgeSlug={item.badgeSlug}
            priceUsdCents={item.priceUsdCents}
            meta={item.meta}
            status={item.status}
          />
        ))}
      </ul>
      {visible.length === 0 && (
        <p className="mt-3 rounded-card border border-border bg-card px-4 py-6 text-center text-[13px] text-text-muted">
          {emptyMessage}
        </p>
      )}
    </>
  );
}
