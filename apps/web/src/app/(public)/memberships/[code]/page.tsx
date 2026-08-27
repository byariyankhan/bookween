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
import { auth } from "@/server/auth";
import { getMembershipForReaderByWriterCode } from "@/server/membership-access";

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
          href={`/id/${membership.writerCode}`}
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
      {/* The frame draws three tappable rows here — payment method, billing
          history, receipt email — each leading to its own screen (08.12,
          08.13). None of those can be built honestly: no payment provider
          has been chosen, so there is no stored payment method, no charge
          to receipt, and no invoice to list. They are stated as facts
          rather than shipped as links onto empty screens. */}
      <div className="divide-y divide-border rounded-card border border-border bg-card px-3.5">
        <MembershipDetailRow icon="▣" label="Payment method" value="None on file yet" />
        <MembershipDetailRow icon="≡" label="Billing history" value="No charges yet" />
        <MembershipDetailRow icon="@" label="Receipt email" value={session.user.email} />
      </div>
      <p className="-mt-1.5 text-[10px] leading-4 text-text-muted">
        Memberships aren&apos;t billed yet — no payment method has been taken and nothing has
        been charged. Receipts will go to your account email once they are.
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
            It won&apos;t renew. Joining again will be possible from{" "}
            {membership.writerName}&apos;s profile once memberships open.
          </p>
        </div>
      )}
    </ScreenShell>
  );
}
