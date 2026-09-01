import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { WRITER_REVENUE_SHARE_PERCENT } from "@/lib/payments";
import { formatUsdCents } from "@/lib/earnings";
import { publicProfileUrl } from "@/lib/public-site";
import { requireAdminPage } from "@/server/admin-auth";
import {
  getMembershipOverview,
  listWriterMembershipStats,
} from "@/server/admin-monetization";

export const metadata: Metadata = {
  title: "Memberships",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// The recurring-revenue picture (founder's ask, 2026-09-01): how many
// memberships exist, what they gross per month, and which writers carry
// it. Read-only — the money itself moves through the ledger and the
// Payouts screen; readers are deliberately not named here, because the
// question this page answers is about writers and totals, not about who
// reads whom.
export default async function AdminMembershipsPage() {
  await requireAdminPage();

  const [overview, writers] = await Promise.all([
    getMembershipOverview(),
    listWriterMembershipStats(),
  ]);

  const tiles = [
    { label: "Active memberships", value: String(overview.activeCount) },
    {
      label: "Access winding down",
      value: String(overview.windingDownCount),
      hint: "canceled, paid through their period",
    },
    { label: "Started this month", value: String(overview.startedThisMonth) },
    {
      label: "Monthly gross",
      value: formatUsdCents(overview.monthlyGrossUsdCents),
      hint: `writers ${formatUsdCents(overview.writerMonthlyUsdCents)} · platform ${formatUsdCents(overview.platformMonthlyUsdCents)}`,
    },
  ];

  return (
    <div className="space-y-8">
      <AdminPageHeader title="Memberships" />
      <p className="text-sm text-text-muted">
        Recurring picture across all writers. Writers keep {WRITER_REVENUE_SHARE_PERCENT}%;
        the split shown here is computed on totals, so it can differ from the ledger by a
        cent of rounding — the ledger is the payout truth.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => (
          <section
            key={tile.label}
            className="rounded-xl border border-admin-border bg-admin-surface p-5"
          >
            <h2 className="text-[13px] leading-[18px] text-text-muted">{tile.label}</h2>
            <p className="mt-2 text-[28px] font-bold leading-9 text-text">{tile.value}</p>
            {tile.hint && <p className="mt-1 text-[12px] leading-4 text-text-muted">{tile.hint}</p>}
          </section>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-text-muted">
          By writer ({writers.length})
        </h2>
        {writers.length === 0 ? (
          <p className="rounded-card border border-border bg-surface px-4 py-6 text-sm text-text-muted">
            No memberships yet. The first Join lands a row here.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-admin-border bg-admin-surface">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-admin-border text-left text-[12px] uppercase tracking-wide text-text-muted">
                  <th className="px-4 py-3 font-semibold">Writer</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 text-right font-semibold">Active</th>
                  <th className="px-4 py-3 text-right font-semibold">Winding down</th>
                  <th className="px-4 py-3 text-right font-semibold">Monthly gross</th>
                  <th className="px-4 py-3 text-right font-semibold">Writer {WRITER_REVENUE_SHARE_PERCENT}%</th>
                  <th className="px-4 py-3 text-right font-semibold">Platform</th>
                </tr>
              </thead>
              <tbody>
                {writers.map((writer) => (
                  <tr key={writer.writerId} className="border-b border-admin-border last:border-b-0">
                    <td className="px-4 py-3">
                      {writer.writerCode ? (
                        <Link
                          href={publicProfileUrl(writer.writerCode)}
                          className="font-semibold text-text hover:underline"
                        >
                          {writer.writerName}
                        </Link>
                      ) : (
                        <span className="font-semibold text-text">{writer.writerName}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-text-muted">
                      {writer.currentPriceUsdCents !== null
                        ? `${formatUsdCents(writer.currentPriceUsdCents)}/mo`
                        : "off"}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-text">
                      {writer.activeMembers}
                    </td>
                    <td className="px-4 py-3 text-right text-text-muted">{writer.windingDown}</td>
                    <td className="px-4 py-3 text-right font-semibold text-text">
                      {formatUsdCents(writer.monthlyGrossUsdCents)}
                    </td>
                    <td className="px-4 py-3 text-right text-text-muted">
                      {formatUsdCents(writer.writerMonthlyUsdCents)}
                    </td>
                    <td className="px-4 py-3 text-right text-text-muted">
                      {formatUsdCents(writer.platformMonthlyUsdCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
