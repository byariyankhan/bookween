import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { RewardEntryForm } from "@/components/admin/reward-entry-form";
import { WithdrawalActions } from "@/components/admin/withdrawal-actions";
import { formatUsdCents } from "@/lib/earnings";
import { formatShortDate } from "@/lib/feed-format";
import { publicProfileUrl } from "@/lib/public-site";
import { requireAdminPage } from "@/server/admin-auth";
import { listRewardsCandidates, listWithdrawals } from "@/server/admin-monetization";
import { PAYOUT_WINDOW_LABEL } from "@/server/earnings";

export const metadata: Metadata = {
  title: "Payouts & Rewards",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// What replaced the Partner Program queue. There is no application to
// approve any more — verification is the gate — so the work here is the
// work that actually exists: decide withdrawals, pay the monthly rewards,
// and correct mistakes.
export default async function AdminMonetizationPage() {
  await requireAdminPage();

  // Both states that still need someone to act: `requested` needs a
  // decision, `approved` needs paying inside the window. Neither is settled.
  const [requested, approved, candidates] = await Promise.all([
    listWithdrawals("requested"),
    listWithdrawals("approved"),
    listRewardsCandidates(),
  ]);
  const awaiting = [...requested, ...approved];

  return (
    <div className="space-y-8">
      <AdminPageHeader title="Payouts & Rewards" />
      <p className="text-sm text-text-muted">
        Withdrawals are paid in the {PAYOUT_WINDOW_LABEL}. Rewards are judged, not
        computed — the numbers below are context, not a score.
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

                <p className="mt-2 text-xs text-text-muted">
                  {request.payoutLabel
                    ? `Payout to ${request.payoutLabel}${request.payoutLast4 ? ` ····${request.payoutLast4}` : ""} (${request.payoutKind})`
                    : // Not an error: no payment provider is chosen yet, so a
                      // writer can request a withdrawal before there is
                      // anywhere to send it. Staff arrange it directly.
                      "No payout account on file — arrange it with the writer."}
                </p>

                <WithdrawalActions id={request.id} status={request.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-text-muted">
          Bookween Rewards ({candidates.length} joined)
        </h2>
        <p className="text-sm text-text-muted">
          Everyone who joined. Published work and readership are shown as context for a
          judgement — there is deliberately no score and no suggested amount, because the
          model does not publish a formula and inventing one here would become that formula.
        </p>
        {candidates.length === 0 ? (
          <p className="rounded-card border border-border bg-surface px-4 py-6 text-sm text-text-muted">
            Nobody has joined Bookween Rewards yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {candidates.map((candidate) => (
              <li key={candidate.userId} className="rounded-card border border-border bg-surface px-4 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-base font-bold text-text">
                    {candidate.code ? (
                      <Link href={publicProfileUrl(candidate.code)} className="text-accent hover:underline">
                        {candidate.name}
                      </Link>
                    ) : (
                      candidate.name
                    )}
                  </p>
                  <p className="text-xs text-text-muted">
                    Joined {formatShortDate(new Date(candidate.joinedRewardsAt))}
                  </p>
                </div>
                <p className="mt-1 text-sm text-text-muted">
                  {candidate.publishedArticles} published · {candidate.distinctReaders} distinct
                  readers · {candidate.activeMembers} members (
                  {formatUsdCents(candidate.membershipMonthlyUsdCents)}/mo) ·{" "}
                  {formatUsdCents(candidate.rewardedThisMonthUsdCents)} rewarded this month
                </p>
                <RewardEntryForm userId={candidate.userId} name={candidate.name} kind="reward" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
