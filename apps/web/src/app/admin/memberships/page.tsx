import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { RewardEntryForm } from "@/components/admin/reward-entry-form";
import { WRITER_REVENUE_SHARE_PERCENT } from "@/lib/payments";
import { formatUsdCents } from "@/lib/earnings";
import { publicProfileUrl } from "@/lib/public-site";
import { requireAdminPage } from "@/server/admin-auth";
import { getMembershipOverview, listRewardsCandidates } from "@/server/admin-monetization";

export const metadata: Metadata = {
  title: "Memberships",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// Memberships and Rewards, one screen, ONE table (founder's rule,
// 2026-09-01): every verified publisher is a row — membership stats
// across, and the reward form right there at the end of the row, because
// the numbers beside it ARE the judging context. Ranked by membership
// traction; writers with no memberships still get a row, because Rewards
// has no opt-in and quality is not gated on having members. Readers are
// deliberately not named anywhere here.
export default async function AdminMembershipsPage() {
  await requireAdminPage();

  const [overview, writers] = await Promise.all([
    getMembershipOverview(),
    listRewardsCandidates(),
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
        Writers keep {WRITER_REVENUE_SHARE_PERCENT}%. Every verified publisher is in Bookween
        Rewards automatically — pay one from their row; an empty description becomes a dated
        “Bookween Reward” line. There is deliberately no score and no suggested amount.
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
          By writer ({writers.length} verified publishers)
        </h2>
        {writers.length === 0 ? (
          <p className="rounded-card border border-border bg-surface px-4 py-6 text-sm text-text-muted">
            No verified publishers yet — writers land here the moment verification approves them.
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
                  <th className="px-4 py-3 font-semibold">Reward</th>
                </tr>
              </thead>
              <tbody>
                {writers.map((writer) => {
                  const writerShare = Math.round(
                    (writer.membershipMonthlyUsdCents * WRITER_REVENUE_SHARE_PERCENT) / 100,
                  );
                  return (
                    <tr key={writer.userId} className="border-b border-admin-border last:border-b-0 align-top">
                      <td className="px-4 py-3">
                        {writer.code ? (
                          <Link
                            href={publicProfileUrl(writer.code)}
                            className="font-semibold text-text hover:underline"
                          >
                            {writer.name}
                          </Link>
                        ) : (
                          <span className="font-semibold text-text">{writer.name}</span>
                        )}
                        <p className="mt-0.5 text-[11px] leading-4 text-text-muted">
                          {writer.publishedArticles} published · {writer.distinctReaders} readers ·{" "}
                          {formatUsdCents(writer.rewardedThisMonthUsdCents)} rewarded this month
                        </p>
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
                        {formatUsdCents(writer.membershipMonthlyUsdCents)}
                      </td>
                      <td className="px-4 py-3 text-right text-text-muted">
                        {formatUsdCents(writerShare)}
                      </td>
                      <td className="px-4 py-3 text-right text-text-muted">
                        {formatUsdCents(writer.membershipMonthlyUsdCents - writerShare)}
                      </td>
                      <td className="px-4 py-3">
                        <RewardEntryForm
                          userId={writer.userId}
                          name={writer.name}
                          kind="reward"
                          compact
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
