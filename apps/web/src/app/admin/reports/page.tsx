import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportActions } from "@/components/admin/report-actions";
import { formatShortDate } from "@/lib/feed-format";
import { requireStaffPage } from "@/server/admin-auth";
import { listReports, type ReportStatus } from "@/server/report-admin";

export const metadata: Metadata = { title: "Reports queue", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TABS: { status: ReportStatus; label: string }[] = [
  { status: "open", label: "Open" },
  { status: "resolved", label: "Resolved" },
  { status: "dismissed", label: "Dismissed" },
];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// Staff-only, gated at three independent layers exactly like
// /admin/verification: proxy.ts's /admin 404-gate, this page's own check,
// and every /api/admin/* route's own check.
export default async function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const staff = await requireStaffPage("/admin/reports");
  if (!staff.ok) notFound();

  const params = await searchParams;
  const statusParam = getParam(params.status);
  const status: ReportStatus = TABS.some((tab) => tab.status === statusParam)
    ? (statusParam as ReportStatus)
    : "open";

  const reports = await listReports(status);

  return (
    <main className="mx-auto min-h-screen max-w-[820px] bg-canvas px-6 py-10 text-text">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Reports queue</h1>
        <div className="flex gap-4">
          <Link href="/admin/users" className="text-sm font-medium text-accent hover:text-accent-hover">
            Users →
          </Link>
          <Link href="/admin/monetization" className="text-sm font-medium text-accent hover:text-accent-hover">
            Monetization queue →
          </Link>
          <Link href="/admin/verification" className="text-sm font-medium text-accent hover:text-accent-hover">
            Verification queue →
          </Link>
        </div>
      </div>
      <p className="mt-1 text-sm text-text-muted">Staff-only review of article and comment reports.</p>

      <div className="mt-6 flex gap-2 border-b border-border">
        {TABS.map((tab) => (
          <Link
            key={tab.status}
            href={`/admin/reports?status=${tab.status}`}
            className={`px-3 pb-3 text-sm font-medium transition-colors ${
              tab.status === status ? "border-b-2 border-accent text-text" : "text-text-muted hover:text-text"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-col divide-y divide-border rounded-card border border-border bg-surface">
        {reports.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-text-muted">No {status} reports.</p>
        )}
        {reports.map((report) => (
          <div key={report.id} className="px-4 py-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-text">
                  {report.reason}
                  <span className="ml-2 rounded-pill bg-canvas px-2 py-0.5 text-[11px] font-medium text-text-muted">
                    {report.targetType}
                  </span>
                </p>
                {report.targetHref ? (
                  <Link
                    href={report.targetHref}
                    className="mt-1 block truncate text-xs text-accent hover:text-accent-hover"
                  >
                    {report.targetLabel}
                  </Link>
                ) : (
                  <p className="mt-1 truncate text-xs text-text-muted">{report.targetLabel}</p>
                )}
                <p className="mt-2 text-xs leading-5 text-body">{report.details}</p>
                <p className="mt-2 text-[11px] text-text-muted">
                  Reported by {report.reporterName} · {formatShortDate(report.createdAt)}
                </p>
              </div>
              {status === "open" && <ReportActions reportId={report.id} />}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
