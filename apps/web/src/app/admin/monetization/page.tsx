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

type QueueFilter = MonetizationApplicationStatus | "all";
const TABS: { status: QueueFilter; label: string }[] = [
  { status: "all", label: "All" },
  { status: "pending", label: "Pending" },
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

// The monetization review queue, redesigned to Figma 478:6 "03 —
// Monetization Requests": stat cards, All/Pending/Approved/Rejected pill
// tabs, and the requests table with inline Approve/Reject. The frame draws
// this as a WITHDRAWAL ledger (dollar amounts, bKash/bank columns) — no
// payout backend exists, so the table carries what the real decision needs
// instead: each applicant's LIVE follower/qualified-view numbers against
// the thresholds, and the money card states plainly that payouts aren't
// live. When a real earnings/payout system ships, that card and an Amount
// column take real values.
export default async function AdminMonetizationQueuePage({
  searchParams,
}: PageProps<"/admin/monetization">) {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const params = await searchParams;
  const statusParam = getParam(params.status);
  const status: QueueFilter = TABS.some((tab) => tab.status === statusParam)
    ? (statusParam as QueueFilter)
    : "pending";

  // The queue is tiny, so fetching pending alongside the active tab keeps
  // the stat cards honest (pending + ready counts) without a second code
  // path. When the pending tab is active it's one fetch, reused.
  const pending = await listMonetizationApplications("pending");
  const applications =
    status === "pending" ? pending : await listMonetizationApplications(status);
  const everything =
    status === "all" ? applications : await listMonetizationApplications("all");

  const approvedCount = everything.filter((a) => a.status === "approved").length;
  const readyCount = pending.filter((a) => a.meetsThresholds).length;

  return (
    <>
      <AdminPageHeader title="Monetization Requests" />
      <div className="flex flex-col gap-6 p-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Applications"
            value={everything.length.toLocaleString("en-US")}
            trend={`${pending.length} awaiting review`}
            trendClass={pending.length > 0 ? "text-admin-warning" : "text-admin-positive"}
            icon={<FileTextIcon className="size-[18px]" />}
          />
          <StatCard
            label="Monetized Writers"
            value={approvedCount.toLocaleString("en-US")}
            trend="Approved so far"
            trendClass="text-text-muted"
            icon={<ShieldCheckIcon className="size-[18px]" />}
          />
          <StatCard
            label="Pending Requests"
            value={pending.length.toLocaleString("en-US")}
            trend={
              pending.length === 0
                ? "All caught up"
                : `${readyCount} meet${readyCount === 1 ? "s" : ""} the thresholds`
            }
            trendClass={pending.length === 0 ? "text-admin-positive" : "text-accent"}
            icon={<ClockIcon className="size-[18px]" />}
          />
          <StatCard
            label="Withdrawal Payouts"
            value="—"
            trend="Not live yet — no payout backend"
            trendClass="text-text-muted"
            icon={<MonetizationIcon className="size-[18px]" />}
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
                    No {status === "all" ? "" : `${status} `}applications.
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
          live at page load — green means the threshold is met. Approval is always this manual
          decision, never the thresholds alone.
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
