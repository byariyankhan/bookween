import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { VerificationRequestActions } from "@/components/admin/verification-request-actions";
import {
  ClockIcon,
  FileTextIcon,
  MonetizationIcon,
  ShieldCheckIcon,
} from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  MONETIZATION_MIN_FOLLOWERS,
  MONETIZATION_MIN_QUALIFIED_VIEWS,
} from "@/lib/earnings";
import { colorForId, formatShortDate } from "@/lib/feed-format";
import { publicProfileUrl } from "@/lib/public-site";
import { getInitials } from "@/lib/user-display";
import { requireAdminPage } from "@/server/admin-auth";
import {
  listMonetizationApplications,
  type MonetizationApplicationStatus,
} from "@/server/monetization";

export const metadata: Metadata = {
  title: "Monetization Requests",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// The founder's 2026-08-26 queue model: a pending application lives in
// "Applied" while the writer is still growing toward the thresholds, and
// MOVES to "Ready for Review" automatically the instant both live numbers
// are met — no stored state, the split IS the live meetsThresholds
// computation, so a writer crossing the line appears here on the next page
// load with nothing to click. Approve sends the row to Approved, Reject to
// Rejected. "pending" survives as a legacy URL param (old links) and shows
// the Applied view.
type QueueFilter = "all" | "applied" | "ready" | "approved" | "rejected";
const TABS: { status: QueueFilter; label: string }[] = [
  { status: "all", label: "All" },
  { status: "applied", label: "Applied" },
  { status: "ready", label: "Ready for Review" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const STATUS_BADGE: Record<MonetizationApplicationStatus, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-admin-warning/12 text-admin-warning" },
  approved: { label: "Approved", className: "bg-accent/12 text-admin-positive" },
  rejected: { label: "Rejected", className: "bg-admin-danger/12 text-admin-danger" },
};

// The monetization review queue: stat cards, All/Applied/Ready-for-Review/
// Approved/Rejected pill tabs (the founder's 2026-08-26 model — see the
// QueueFilter comment above), and the requests table with inline
// Approve/Reject. The layout descends from Figma 478:6, which drew this as
// a WITHDRAWAL ledger (dollar amounts, bKash/bank columns) — no payout
// backend exists, so the table carries what the real decision needs
// instead: each applicant's LIVE follower/qualified-view numbers against
// the thresholds. When a real earnings/payout system ships, an Amount
// column takes real values.
export default async function AdminMonetizationQueuePage({
  searchParams,
}: PageProps<"/admin/monetization">) {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const params = await searchParams;
  const statusParam = getParam(params.status);
  const status: QueueFilter = TABS.some((tab) => tab.status === statusParam)
    ? (statusParam as QueueFilter)
    : "applied";

  // The queue is tiny, so one "all" fetch powers every tab and stat card —
  // the Applied/Ready split is filtered from the same live rows, so the two
  // lists and their counts can never disagree with each other.
  const everything = await listMonetizationApplications("all");
  const pending = everything.filter((a) => a.status === "pending");
  const applied = pending.filter((a) => !a.meetsThresholds);
  const ready = pending.filter((a) => a.meetsThresholds);
  const approvedCount = everything.filter((a) => a.status === "approved").length;

  const applications =
    status === "all"
      ? everything
      : status === "applied"
        ? applied
        : status === "ready"
          ? ready
          : everything.filter((a) => a.status === status);

  const tabCounts: Record<QueueFilter, number> = {
    all: everything.length,
    applied: applied.length,
    ready: ready.length,
    approved: approvedCount,
    rejected: everything.filter((a) => a.status === "rejected").length,
  };

  return (
    <>
      <AdminPageHeader title="Monetization Requests" />
      <div className="flex flex-col gap-6 p-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Applications"
            value={everything.length.toLocaleString("en-US")}
            trend={`${pending.length} in the pipeline`}
            trendClass={pending.length > 0 ? "text-admin-warning" : "text-admin-positive"}
            icon={<FileTextIcon className="size-[18px]" />}
          />
          <StatCard
            label="Applied"
            value={applied.length.toLocaleString("en-US")}
            trend="Growing toward the thresholds"
            trendClass="text-text-muted"
            icon={<ClockIcon className="size-[18px]" />}
          />
          <StatCard
            label="Ready for Review"
            value={ready.length.toLocaleString("en-US")}
            trend={ready.length === 0 ? "Nobody waiting on you" : "Criteria complete — decide"}
            trendClass={ready.length === 0 ? "text-admin-positive" : "text-accent"}
            icon={<MonetizationIcon className="size-[18px]" />}
          />
          <StatCard
            label="Monetized Writers"
            value={approvedCount.toLocaleString("en-US")}
            trend="Approved so far"
            trendClass="text-text-muted"
            icon={<ShieldCheckIcon className="size-[18px]" />}
          />
        </div>

        <nav className="flex flex-wrap gap-2" aria-label="Application status">
          {TABS.map((tab) => (
            <Link
              key={tab.status}
              href={`/admin/monetization?status=${tab.status}`}
              className={`rounded-lg border px-4 py-2 text-[13px] transition-colors ${
                tab.status === status
                  ? "border-accent bg-accent font-semibold text-accent-contrast"
                  : "border-admin-border bg-admin-surface font-medium text-text-muted hover:text-text"
              }`}
            >
              {tab.label}
              <span
                className={`ml-1.5 text-[11px] ${
                  tab.status === status ? "text-accent-contrast/80" : "text-text-muted"
                }`}
              >
                {tabCounts[tab.status]}
              </span>
            </Link>
          ))}
        </nav>

        <div className="overflow-x-auto rounded-xl border border-admin-border bg-admin-surface">
          <table className="w-full min-w-[980px] border-collapse text-left">
            <thead>
              <tr className="border-b border-admin-border text-[13px] font-semibold text-text-muted">
                <th scope="col" className="py-3.5 pl-5 pr-4 font-semibold">Writer Name</th>
                <th scope="col" className="py-3.5 pr-4 font-semibold">Email</th>
                <th scope="col" className="w-[110px] py-3.5 pr-4 font-semibold">Followers</th>
                <th scope="col" className="w-[130px] py-3.5 pr-4 font-semibold">Qualified Views</th>
                <th scope="col" className="w-[120px] py-3.5 pr-4 font-semibold">Applied</th>
                <th scope="col" className="w-[110px] py-3.5 pr-4 font-semibold">Status</th>
                <th scope="col" className="w-[190px] py-3.5 pr-5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {applications.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-[13px] text-text-muted">
                    {status === "applied" && "No applications building toward the thresholds."}
                    {status === "ready" &&
                      "No writer has completed the criteria yet — applications move here automatically the moment both thresholds are met."}
                    {status === "approved" && "No approved applications."}
                    {status === "rejected" && "No rejected applications."}
                    {status === "all" && "No applications."}
                  </td>
                </tr>
              )}
              {applications.map((application) => (
                <tr key={application.id} className="border-b border-admin-border align-top last:border-0">
                  <td className="max-w-0 truncate py-3.5 pl-5 pr-4">
                    <span className="flex items-center gap-2.5">
                      <UserAvatar
                        image={application.applicantImage}
                        name={application.applicantName}
                        initials={getInitials(application.applicantName)}
                        color={colorForId(application.userId)}
                        className="size-7 text-[10px]"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold text-text">
                          {application.applicantCode ? (
                            <a href={publicProfileUrl(application.applicantCode)} target="_blank" rel="noreferrer" className="hover:text-accent">
                              {application.applicantName}
                            </a>
                          ) : (
                            application.applicantName
                          )}
                        </span>
                        <span className="block truncate text-[11px] text-text-muted">
                          {application.verifiedCategoryName ?? application.verifiedCategory ?? "Unverified"}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="max-w-0 truncate py-4 pr-4 text-[13px] text-text-muted">
                    {application.applicantEmail}
                  </td>
                  <td
                    className={`py-4 pr-4 text-[13px] font-semibold ${
                      application.followerCount >= MONETIZATION_MIN_FOLLOWERS
                        ? "text-admin-positive"
                        : "text-text"
                    }`}
                  >
                    {application.followerCount.toLocaleString("en-US")}
                  </td>
                  <td
                    className={`py-4 pr-4 text-[13px] font-semibold ${
                      application.qualifiedViews >= MONETIZATION_MIN_QUALIFIED_VIEWS
                        ? "text-admin-positive"
                        : "text-text"
                    }`}
                  >
                    {application.qualifiedViews.toLocaleString("en-US")}
                  </td>
                  <td className="py-4 pr-4 text-[13px] text-text-muted">
                    {formatShortDate(application.createdAt)}
                  </td>
                  <td className="py-4 pr-4">
                    <span className="flex flex-col items-start gap-1">
                      <span
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold ${STATUS_BADGE[application.status].className}`}
                      >
                        {STATUS_BADGE[application.status].label}
                      </span>
                      {application.status === "pending" && (
                        <span
                          className={`text-[10px] font-medium ${
                            application.meetsThresholds ? "text-accent" : "text-text-muted"
                          }`}
                        >
                          {application.meetsThresholds ? "Ready for review" : "Below thresholds"}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="py-3.5 pr-5">
                    <div className="flex justify-end">
                      {application.status === "pending" ? (
                        <VerificationRequestActions
                          applicationId={application.id}
                          endpoint="/api/admin/monetization/applications"
                        />
                      ) : (
                        <span className="max-w-[180px] text-right text-[12px] text-text-muted">
                          {application.reviewedAt
                            ? `Processed ${formatShortDate(application.reviewedAt)}`
                            : "Processed"}
                          {application.decisionReason && (
                            <span className="mt-0.5 block truncate text-[11px]">
                              {application.decisionReason}
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-text-muted">
          Thresholds: {MONETIZATION_MIN_FOLLOWERS.toLocaleString("en-US")} followers ·{" "}
          {MONETIZATION_MIN_QUALIFIED_VIEWS.toLocaleString("en-US")} qualified views. Numbers are
          live at page load — an application sits in Applied while the writer grows, and moves to
          Ready for Review automatically the moment both thresholds are met. Approve → Approved,
          Reject → Rejected; approval is always this manual decision (approving early from Applied
          is allowed as an override). Withdrawal payouts are not live yet — no payout backend
          exists.
        </p>
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  trend,
  trendClass,
  icon,
}: {
  label: string;
  value: string;
  trend: string;
  trendClass: string;
  icon: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] leading-[18px] text-text-muted">{label}</h2>
        <span className="flex items-center rounded-lg bg-accent/12 p-2 text-accent">{icon}</span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-[28px] font-bold leading-9 text-text">{value}</p>
        <p className={`text-xs font-medium leading-4 ${trendClass}`}>{trend}</p>
      </div>
    </section>
  );
}
