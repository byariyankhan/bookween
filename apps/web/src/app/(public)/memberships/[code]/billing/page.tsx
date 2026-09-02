import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { MembershipSectionLabel } from "@/components/memberships/membership-parts";
import { ScreenShell } from "@/components/ui/screen-shell";
import { formatUsdCents } from "@/lib/currency";
import { formatMembershipFullDate } from "@/lib/memberships";
import { auth } from "@/server/auth";
import {
  getMembershipForReaderByWriterCode,
  getMembershipPayments,
} from "@/server/membership-access";

export const metadata: Metadata = {
  title: "Billing History",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 08.13 Billing History & Receipts — Reader (664:86).
//
// Reads OUR OWN record of each charge (0070), not the provider's API: a
// reader's billing history has to render when the provider is slow, and
// every field shown here arrived in a webhook we already accept and
// verify. Nothing is computed from a tax breakdown this system
// deliberately does not store — the amount shown is the membership price
// the charge was for, and the page says so rather than implying it is the
// final total the reader's card saw.
export default async function BillingHistoryPage({
  params,
}: PageProps<"/memberships/[code]/billing">) {
  const session = await auth.api.getSession({ headers: await headers() });
  const { code } = await params;
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/memberships/${code}/billing`)}`);
  }

  const membership = await getMembershipForReaderByWriterCode(session.user.id, code);
  if (!membership) notFound();

  const payments = await getMembershipPayments(session.user.id, membership.writerId);

  return (
    <ScreenShell title="Billing History" fallbackHref={`/memberships/${code}`}>
      <p className="-mt-1 text-[11px] leading-4 text-text-muted">
        Payments for your membership with {membership.writerName}.
      </p>

      {payments.length === 0 ? (
        <div className="rounded-card border border-border bg-card p-3.5">
          <p className="text-[13px] font-semibold text-text">No payments yet</p>
          <p className="mt-1 text-[11px] leading-4 text-text-muted">
            {/* Both real cases, distinguished rather than blurred into one
                vague line: a membership can exist with its first charge
                still settling. */}
            {membership.providerRef
              ? "Your first payment appears here once it is confirmed."
              : "This membership has no charges on file."}
          </p>
        </div>
      ) : (
        <>
          <MembershipSectionLabel>Payments</MembershipSectionLabel>
          <ul className="divide-y divide-border rounded-card border border-border bg-card px-3.5">
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-start justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-text">
                    {formatMembershipFullDate(payment.paidAt)}
                  </span>
                  <span className="mt-0.5 block truncate text-[10px] text-text-muted">
                    {/* The provider's own receipt number when it sent one;
                        otherwise its transaction id, which is the same
                        reference support would ask for. Never invented. */}
                    {payment.invoiceNumber
                      ? `Receipt ${payment.invoiceNumber}`
                      : `Ref ${payment.providerTransactionId}`}
                  </span>
                </span>
                <span className="shrink-0 text-[13px] font-bold text-text">
                  {formatUsdCents(payment.amountUsdCents)}
                </span>
              </li>
            ))}
          </ul>
          <p className="-mt-1 text-[10px] leading-4 text-text-muted">
            Amounts shown are the membership price. Any tax added at payment appears on the
            provider&apos;s receipt, which is emailed to you for every charge.
          </p>
        </>
      )}
    </ScreenShell>
  );
}
