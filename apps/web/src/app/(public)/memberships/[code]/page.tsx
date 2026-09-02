import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  MembershipDetailRow,
  MembershipSectionLabel,
  MembershipStatusPill,
} from "@/components/memberships/membership-parts";
import { ScreenShell } from "@/components/ui/screen-shell";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WriterBadge } from "@/components/verification/writer-badge";
import { formatUsdCents } from "@/lib/currency";
import { formatMembershipFullDate, formatMembershipMonth } from "@/lib/memberships";
import { writerProfileTabParam } from "@/lib/writer-profile-tabs";
import { auth } from "@/server/auth";
import {
  getMembershipForReaderByWriterCode,
  getMembershipPayments,
} from "@/server/membership-access";

export const metadata: Metadata = {
  title: "Manage Membership",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 08.05 Manage Membership — Reader (629:2). Addressed by the writer's
// profile code, which is how the reader got here; a membership id is a
// number they have never seen.
export default async function ManageMembershipPage({
  params,
}: PageProps<"/memberships/[code]">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const { code } = await params;
  const membership = await getMembershipForReaderByWriterCode(session.user.id, code);
  if (!membership) {
    notFound();
  }

  const isActive = membership.status === "active";
  // Only the count — the rows themselves belong to 08.13. A member should
  // be able to see from here whether there is anything to look at.
  const paymentCount = (
    await getMembershipPayments(session.user.id, membership.writerId)
  ).length;

  return (
    <ScreenShell title="Manage Membership" fallbackHref="/memberships">
      <section className="flex flex-col gap-3 rounded-card border border-border bg-card p-3.5">
        <div className="flex items-start gap-3">
          <UserAvatar
            name={membership.writerName}
            image={membership.writerImage}
            className="size-12 shrink-0 text-[13px]"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              {membership.writerCode ? (
                <Link
                  href={`/id/${membership.writerCode}`}
                  className="truncate text-[15px] font-bold text-text hover:underline focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {membership.writerName}
                </Link>
              ) : (
                <span className="truncate text-[15px] font-bold text-text">
                  {membership.writerName}
                </span>
              )}
              <WriterBadge slug={membership.writerBadgeSlug} className="size-3.5 shrink-0" />
            </div>
            {/* The frame prints "Verified Publisher" flat. Only a writer
                with a real approved category gets that line — everyone else
                gets nothing rather than a credential they were not given. */}
            {membership.writerBadgeSlug && (
              <p className="mt-1 text-[10px] font-semibold text-online">Verified publisher</p>
            )}
          </div>
          <MembershipStatusPill status={membership.status} />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <p className="text-[22px] font-extrabold leading-none text-text">
            {formatUsdCents(membership.priceUsdCents)}/month
          </p>
          <p className="text-[10px] text-text-muted">
            {isActive ? "Supporting this writer monthly" : "No longer renewing"}
          </p>
        </div>
      </section>

      <MembershipSectionLabel>Membership details</MembershipSectionLabel>
      <div className="divide-y divide-border rounded-card border border-border bg-card px-3.5">
        <MembershipDetailRow
          icon="✓"
          label="Status"
          accent={isActive}
          value={isActive ? "Active" : "Canceled"}
        />
        <MembershipDetailRow
          icon="◷"
          label="Started"
          value={formatMembershipMonth(membership.startedAt)}
        />
        <MembershipDetailRow
          icon="↻"
          label={isActive ? "Next renewal" : "Access until"}
          // Nothing renews yet, because nothing has been billed yet. The
          // frame's date is a placeholder; an em dash is the true answer
          // until a billing period exists to print.
          value={
            membership.currentPeriodEnd
              ? formatMembershipFullDate(membership.currentPeriodEnd)
              : "—"
          }
        />
      </div>

      <MembershipSectionLabel>Access</MembershipSectionLabel>
      {membership.writerCode ? (
        <Link
          /* The shelf, not the profile's default tab. This row promises a
             destination — landing on Articles and leaving the reader to
             find the right tab themselves is what it used to do. */
          href={`/id/${membership.writerCode}?tab=${writerProfileTabParam("Member-only")}`}
          className="flex items-center gap-3 rounded-card border border-border bg-card p-3.5 transition-colors hover:border-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span aria-hidden="true" className="text-base font-bold text-online">
            ▣
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-text">
              Members-only articles
            </span>
            <span className="mt-0.5 block text-[10px] text-text-muted">
              Read every member-only post from this writer.
            </span>
          </span>
          <span aria-hidden="true" className="text-lg leading-none text-text-muted">
            &rsaquo;
          </span>
        </Link>
      ) : null}

      <MembershipSectionLabel>Billing &amp; payment</MembershipSectionLabel>
      {/* These three rows were flat text saying "None on file yet" / "No
          charges yet" / "Memberships aren't billed yet". That was true
          when this screen shipped and became FALSE the day Paddle went in
          — a real member with real charges was being told none existed.
          They are real destinations now (08.12, 08.13), and the ones that
          still have nothing behind them say so per membership rather than
          per product. */}
      <div className="divide-y divide-border rounded-card border border-border bg-card px-3.5">
        {membership.providerRef ? (
          <Link
            href={`/memberships/${code}/payment-method`}
            className="flex items-center gap-3 py-3 transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span aria-hidden="true" className="w-4 text-center text-[13px] text-text-muted">
              ▣
            </span>
            <span className="flex-1 text-[11px] text-text-muted">Payment method</span>
            <span className="text-[11px] font-semibold text-text">Update</span>
            <span aria-hidden="true" className="text-base leading-none text-text-muted">
              &rsaquo;
            </span>
          </Link>
        ) : (
          <MembershipDetailRow icon="▣" label="Payment method" value="Not billed" />
        )}
        <Link
          href={`/memberships/${code}/billing`}
          className="flex items-center gap-3 py-3 transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span aria-hidden="true" className="w-4 text-center text-[13px] text-text-muted">
            ≡
          </span>
          <span className="flex-1 text-[11px] text-text-muted">Billing history</span>
          <span className="text-[11px] font-semibold text-text">
            {paymentCount === 0
              ? "None yet"
              : `${paymentCount} payment${paymentCount === 1 ? "" : "s"}`}
          </span>
          <span aria-hidden="true" className="text-base leading-none text-text-muted">
            &rsaquo;
          </span>
        </Link>
        <MembershipDetailRow icon="@" label="Receipt email" value={session.user.email} />
      </div>
      <p className="-mt-1.5 text-[10px] leading-4 text-text-muted">
        {membership.providerRef
          ? "Renewals are charged by our payment provider, which emails a receipt for every charge to your account email."
          : "This membership isn't billed through a payment provider."}
      </p>

      <MembershipSectionLabel>Manage</MembershipSectionLabel>
      {isActive ? (
        <div className="flex items-center gap-3 rounded-card border border-border bg-card p-3.5">
          <span aria-hidden="true" className="text-base font-bold text-online">
            ↻
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-text">Auto-renew is on</span>
            <span className="mt-0.5 block text-[10px] text-text-muted">
              Cancel to stop future renewals. You keep access to the period you paid for.
            </span>
          </span>
          <Link
            href={`/memberships/${code}/cancel`}
            className="shrink-0 text-[10px] font-semibold text-error hover:underline focus-visible:ring-2 focus-visible:ring-accent"
          >
            Cancel membership
          </Link>
        </div>
      ) : (
        <div className="rounded-card border border-border bg-card p-3.5">
          <p className="text-xs font-semibold text-text">This membership is canceled</p>
          <p className="mt-1 text-[10px] leading-4 text-text-muted">
            It won&apos;t renew. You can join again any time from{" "}
            {membership.writerName}&apos;s profile.
          </p>
        </div>
      )}
    </ScreenShell>
  );
}
