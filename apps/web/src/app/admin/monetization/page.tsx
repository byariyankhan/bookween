import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DecisionActions } from "@/components/admin/decision-actions";
import {
  MONETIZATION_MIN_FOLLOWERS,
  MONETIZATION_MIN_QUALIFIED_VIEWS,
} from "@/lib/earnings";
import { formatShortDate } from "@/lib/feed-format";
import { requireStaffPage } from "@/server/admin-auth";
import {
  listMonetizationApplications,
  type MonetizationApplicationStatus,
} from "@/server/monetization";

export const metadata: Metadata = {
  title: "Monetization queue",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const TABS: { status: MonetizationApplicationStatus; label: string }[] = [
  { status: "pending", label: "Pending" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// The staff review queue for monetization applications — the founder's
// "admin panel notification": an application whose live numbers meet the
// thresholds shows up here flagged Ready for review, and manual approval
// (never the thresholds alone) is what opens the writer's earnings
// dashboard and membership features. Same three-layer gating as every
// admin surface: proxy 404, this page's own check, and the API routes'
// independent checks.
export default async function AdminMonetizationQueuePage({
  searchParams,
}: PageProps<"/admin/monetization">) {
  const staff = await requireStaffPage("/admin/monetization");
  if (!staff.ok) notFound();

  const params = await searchParams;
  const statusParam = getParam(params.status);
  const status: MonetizationApplicationStatus = TABS.some((tab) => tab.status === statusParam)
    ? (statusParam as MonetizationApplicationStatus)
    : "pending";

  const applications = await listMonetizationApplications(status);

  return (
    <main className="mx-auto min-h-screen max-w-[820px] bg-canvas px-6 py-10 text-text">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Monetization queue</h1>
        <div className="flex gap-4">
          <Link href="/admin/users" className="text-sm font-medium text-accent hover:text-accent-hover">
            Users →
          </Link>
          <Link href="/admin/verification" className="text-sm font-medium text-accent hover:text-accent-hover">
            Verification queue →
          </Link>
          <Link href="/admin/reports" className="text-sm font-medium text-accent hover:text-accent-hover">
            Reports queue →
          </Link>
        </div>
      </div>
      <p className="mt-1 text-sm text-text-muted">
        Thresholds: {MONETIZATION_MIN_FOLLOWERS.toLocaleString("en-US")} followers ·{" "}
        {MONETIZATION_MIN_QUALIFIED_VIEWS.toLocaleString("en-US")} qualified views. Numbers below
        are live, computed at page load.
      </p>

      <nav className="mt-6 flex gap-2" aria-label="Application status">
        {TABS.map((tab) => (
          <Link
            key={tab.status}
            href={`/admin/monetization?status=${tab.status}`}
            className={`rounded-pill px-4 py-2 text-sm font-medium transition-colors ${
              tab.status === status
                ? "bg-accent text-accent-contrast"
                : "border border-border text-text-muted hover:text-text"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <div className="mt-6 space-y-4">
        {applications.length === 0 ? (
          <p className="rounded-card border border-border bg-surface px-4 py-8 text-center text-sm text-text-muted">
            No {status} applications.
          </p>
        ) : (
          applications.map((application) => (
            <section key={application.id} className="rounded-card border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold">
                    {application.applicantCode ? (
                      <Link
                        href={`/id/${application.applicantCode}`}
                        className="hover:text-accent"
                      >
                        {application.applicantName}
                      </Link>
                    ) : (
                      application.applicantName
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    {application.verifiedCategoryName ?? application.verifiedCategory ?? "Unverified"} · applied{" "}
                    {formatShortDate(application.createdAt)}
                    {application.reviewedAt
                      ? ` · reviewed ${formatShortDate(application.reviewedAt)}`
                      : ""}
                  </p>
                </div>
                <span
                  className={`rounded-pill px-3 py-1 text-xs font-semibold ${
                    application.meetsThresholds
                      ? "bg-accent/15 text-accent"
                      : "bg-surface-hover text-text-muted"
                  }`}
                >
                  {application.meetsThresholds ? "Ready for review" : "Below thresholds"}
                </span>
              </div>

              <dl className="mt-3 flex gap-6 text-sm">
                <div>
                  <dt className="text-xs text-text-muted">Followers</dt>
                  <dd className="font-semibold">
                    {application.followerCount.toLocaleString("en-US")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-text-muted">Qualified views</dt>
                  <dd className="font-semibold">
                    {application.qualifiedViews.toLocaleString("en-US")}
                  </dd>
                </div>
              </dl>

              {application.decisionReason && (
                <p className="mt-3 rounded-control bg-canvas px-3 py-2 text-sm text-text-muted">
                  Reason: {application.decisionReason}
                </p>
              )}

              {application.status === "pending" && (
                <DecisionActions
                  applicationId={application.id}
                  endpoint="/api/admin/monetization/applications"
                  returnTo="/admin/monetization"
                />
              )}
            </section>
          ))
        )}
      </div>
    </main>
  );
}
