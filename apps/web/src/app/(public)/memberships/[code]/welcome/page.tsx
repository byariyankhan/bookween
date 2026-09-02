import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { MembershipActivationWatch } from "@/components/memberships/membership-activation-watch";
import { ScreenShell } from "@/components/ui/screen-shell";
import { formatUsdCents } from "@/lib/currency";
import { formatMembershipFullDate } from "@/lib/memberships";
import { safeReturnPath } from "@/lib/return-path";
import { writerProfileTabParam } from "@/lib/writer-profile-tabs";
import { auth } from "@/server/auth";
import { getMembershipForReaderByWriterCode, getMembershipOffer } from "@/server/membership-access";

export const metadata: Metadata = {
  title: "Membership active",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 08.04 Membership Success — Reader (625:81). Where a completed checkout
// lands.
//
// The one thing this screen must not do is claim success before it is
// true. Payment completing and the membership existing are two different
// events: the provider's overlay reports the first, and the second only
// happens when the webhook lands (seconds later, usually). So this page
// renders from the REAL membership row, and while that row does not exist
// yet it says so and keeps refreshing — rather than printing a confirmed
// plan from a client-side callback that could be wrong.
export default async function MembershipWelcomePage({
  params,
  searchParams,
}: PageProps<"/memberships/[code]/welcome">) {
  const session = await auth.api.getSession({ headers: await headers() });
  const { code } = await params;
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/memberships/${code}/welcome`)}`);
  }

  const membership = await getMembershipForReaderByWriterCode(session.user.id, code);
  const { next: nextParam } = await searchParams;
  const next = safeReturnPath(typeof nextParam === "string" ? nextParam : null);

  if (!membership) {
    // No row yet. Either the webhook is still in flight, or this reader
    // never actually paid — the offer lookup tells the two apart, and a
    // writer who does not exist at all is a 404 either way.
    const offer = await getMembershipOffer(session.user.id, code);
    if (!offer) notFound();

    return (
      <ScreenShell title="Membership" fallbackHref={next ?? `/id/${code}`}>
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span
            aria-hidden="true"
            className="flex size-16 items-center justify-center rounded-full border-2 border-accent/40 text-2xl text-online"
          >
            ◷
          </span>
          <p className="text-[18px] font-extrabold text-text">Confirming your payment</p>
          <p className="max-w-[260px] text-[11px] leading-4 text-text-muted">
            This takes a few seconds. Your membership appears here as soon as the payment is
            confirmed — you can safely leave this page.
          </p>
        </div>
        {/* Re-renders this server component until the row exists. Bounded,
            and it says the truthful thing when it gives up. */}
        <MembershipActivationWatch />
        <Link
          href={`/memberships/${code}`}
          className="flex h-11 items-center justify-center rounded-control border border-border text-[13px] font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          Manage membership
        </Link>
      </ScreenShell>
    );
  }

  const isActive = membership.status === "active";

  return (
    <ScreenShell title="Membership active" fallbackHref={next ?? `/id/${code}`}>
      <div className="flex flex-col items-center gap-2.5 pb-2 pt-6 text-center">
        <span
          aria-hidden="true"
          className="flex size-16 items-center justify-center rounded-full bg-accent/[0.18] text-2xl font-bold text-online"
        >
          ✓
        </span>
        <p className="text-[20px] font-extrabold leading-tight text-text">
          You&apos;re now supporting
        </p>
        <p className="text-[18px] font-extrabold leading-tight text-online">
          {membership.writerName}
        </p>
        <p className="max-w-[270px] text-[11px] leading-4 text-text-muted">
          Your membership is active and members-only articles are now available to you.
        </p>
      </div>

      <div className="divide-y divide-border rounded-card border border-border bg-card px-3.5">
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">
            Plan
          </span>
          <span className="text-[12px] font-semibold text-text">Monthly membership</span>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">
            Amount
          </span>
          <span className="text-[12px] font-semibold text-text">
            {formatUsdCents(membership.priceUsdCents)}/month
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">
            {isActive ? "Next renewal" : "Access until"}
          </span>
          {/* The provider sends the period end on activation; until that
              event lands there is no date to print, and an em dash is the
              true answer rather than today plus a month. */}
          <span className="text-[12px] font-semibold text-text">
            {membership.currentPeriodEnd
              ? formatMembershipFullDate(membership.currentPeriodEnd)
              : "—"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-text-muted">
            Status
          </span>
          <span
            className={`text-[12px] font-semibold ${isActive ? "text-online" : "text-text-muted"}`}
          >
            {isActive ? "Active" : "Canceled"}
          </span>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-card border border-accent/25 bg-accent/[0.08] p-3">
        <span aria-hidden="true" className="text-sm font-bold leading-4 text-online">
          i
        </span>
        <p className="text-[10px] leading-4 text-text-muted">
          You can cancel from Manage membership. Access remains until the current paid period
          ends.
        </p>
      </div>

      <Link
        href={next ?? `/id/${code}?tab=${writerProfileTabParam("Member-only")}`}
        className="flex h-12 items-center justify-center rounded-control bg-accent text-sm font-bold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
      >
        {/* Back to the article they were reading when they pressed Join,
            when there was one — otherwise the writer's profile opened on
            the Member-only shelf, which is what the button says. */}
        {next ? "Back to the article" : "Read members-only articles"}
      </Link>
      <Link
        href={`/memberships/${code}`}
        className="flex h-11 items-center justify-center rounded-control border border-border text-[13px] font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
      >
        Manage membership
      </Link>
      <p className="text-center text-[10px] text-text-muted">
        Bookween Rewards are separate from reader memberships.
      </p>
    </ScreenShell>
  );
}
