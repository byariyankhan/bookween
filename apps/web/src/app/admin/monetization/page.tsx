import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { WithdrawalActions } from "@/components/admin/withdrawal-actions";
import { formatUsdCents } from "@/lib/earnings";
import { formatShortDate } from "@/lib/feed-format";
import { countryName } from "@/lib/geo";
import { publicProfileUrl } from "@/lib/public-site";
import { requireAdminPage } from "@/server/admin-auth";
import { listWithdrawals } from "@/server/admin-monetization";
import { PAYOUT_WINDOW_LABEL } from "@/server/earnings";

export const metadata: Metadata = {
  title: "Payouts",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// Payouts only (founder's rule, 2026-09-01): this screen is money going
// OUT — withdrawal decisions and the window they are paid in. Rewards
// live with memberships on /admin/memberships, where the judging context
// (members, readership) already is.
export default async function AdminMonetizationPage() {
  await requireAdminPage();

  // Both states that still need someone to act: `requested` needs a
  // decision, `approved` needs paying inside the window. Neither is settled.
  const [requested, approved] = await Promise.all([
    listWithdrawals("requested"),
    listWithdrawals("approved"),
  ]);
  const awaiting = [...requested, ...approved];

  return (
    <div className="space-y-8">
      <AdminPageHeader title="Payouts" />
      <p className="text-sm text-text-muted">
        Withdrawals are paid in the {PAYOUT_WINDOW_LABEL}.
      </p>

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-text-muted">
          Withdrawal requests ({awaiting.length})
        </h2>
        {awaiting.length === 0 ? (
          <p className="rounded-card border border-border bg-surface px-4 py-6 text-sm text-text-muted">
            Nothing waiting. Requests appear here the moment a writer submits one.
          </p>
        ) : (
          <ul className="space-y-3">
            {awaiting.map((request) => (
              <li key={request.id} className="rounded-card border border-border bg-surface px-4 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-text">
                      {formatUsdCents(request.amountUsdCents)}
                      <span className="ml-2 text-xs font-medium uppercase text-text-muted">
                        {request.status}
                      </span>
                    </p>
                    <p className="text-sm text-text-muted">
                      {request.writerCode ? (
                        <Link href={publicProfileUrl(request.writerCode)} className="text-accent hover:underline">
                          {request.writerName}
                        </Link>
                      ) : (
                        request.writerName
                      )}{" "}
                      · {request.writerEmail}
                    </p>
                  </div>
                  <p className="text-xs text-text-muted">
                    Requested {formatShortDate(new Date(request.requestedAt))}
                  </p>
                </div>

                {request.payoutLabel ? (
                  // The transfer sheet (founder's rule, 2026-09-02): staff
                  // pay manually, so the full details the writer submitted
                  // are right here — this admin screen is the one place
                  // they appear.
                  <div className="mt-2 rounded-card border border-admin-border bg-admin-surface px-3 py-2 text-xs text-text-muted">
                    <p className="font-semibold text-text">
                      {request.payoutLabel} ({request.payoutKind})
                    </p>
                    {request.payoutHolderName && <p>Holder: {request.payoutHolderName}</p>}
                    {request.payoutAccountNumber ? (
                      <p>
                        Account:{" "}
                        <span className="select-all font-mono text-text">
                          {request.payoutAccountNumber}
                        </span>
                      </p>
                    ) : (
                      <p>
                        ····{request.payoutLast4} — full number not on file (account predates
                        payout details); confirm with the writer.
                      </p>
                    )}
                    {request.payoutBranch && <p>Branch: {request.payoutBranch}</p>}
                    {request.payoutCountry && (
                      <p>Country: {countryName(request.payoutCountry) ?? request.payoutCountry}</p>
                    )}
                  </div>
                ) : (
                  // Not an error: a writer can request a withdrawal before
                  // adding an account. Staff arrange it directly.
                  <p className="mt-2 text-xs text-text-muted">
                    No payout account on file — arrange it with the writer.
                  </p>
                )}

                <WithdrawalActions id={request.id} status={request.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

    </div>
  );
}
