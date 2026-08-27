// Membership formatting and the two sums 08.01's stat row prints. Client-safe
// — no `db` import — so the reader's list, the writer's list and the manage
// screen all say the same thing about the same row.

export type MembershipLike = {
  status: "active" | "canceled";
  priceUsdCents: number;
  currentPeriodEnd: Date | string | null;
};

export function formatMembershipMonth(value: Date | string): string {
  return new Date(value).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

export function formatMembershipDay(value: Date | string): string {
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function formatMembershipFullDate(value: Date | string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// The second line of a membership row. A cancelled membership keeps saying
// when the access it already paid for runs out — that is the whole reason
// it stays on the list at all.
//
// `currentPeriodEnd` is nullable and, with no billing periods yet, is null
// on every row that could exist today. The line degrades to the plain fact
// rather than inventing a date.
export function membershipRowMeta(membership: {
  status: "active" | "canceled";
  startedAt: Date | string;
  currentPeriodEnd: Date | string | null;
}): string {
  if (membership.status === "canceled") {
    return membership.currentPeriodEnd
      ? `Canceled · access until ${formatMembershipDay(membership.currentPeriodEnd)}`
      : "Canceled";
  }
  return membership.currentPeriodEnd
    ? `Renews ${formatMembershipDay(membership.currentPeriodEnd)}`
    : `Started ${formatMembershipMonth(membership.startedAt)}`;
}

// What the reader pays each month from here on. Cancelled memberships are
// excluded: they will not be charged again, and counting them would tell
// someone who just cancelled that they are still spending the money.
export function monthlyTotalUsdCents(memberships: MembershipLike[]): number {
  return memberships
    .filter((membership) => membership.status === "active")
    .reduce((total, membership) => total + membership.priceUsdCents, 0);
}

// The soonest renewal still ahead, or null when nothing renews — no
// membership is active, or none has a billing period yet.
export function nextRenewal(memberships: MembershipLike[], now: Date = new Date()): Date | null {
  const dates = memberships
    .filter((membership) => membership.status === "active" && membership.currentPeriodEnd)
    .map((membership) => new Date(membership.currentPeriodEnd as Date | string))
    .filter((date) => !Number.isNaN(date.getTime()) && date.getTime() >= now.getTime())
    .sort((a, b) => a.getTime() - b.getTime());

  return dates[0] ?? null;
}
