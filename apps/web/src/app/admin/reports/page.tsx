import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ReportsManager } from "@/components/admin/reports-manager";
import { requireAdminPage } from "@/server/admin-auth";
import {
  getReportCounts,
  listReports,
  REPORTS_PAGE_SIZE,
  type ReportStatus,
} from "@/server/report-admin";

export const metadata: Metadata = { title: "Reported Content", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TABS: { status: ReportStatus; label: string }[] = [
  { status: "open", label: "Open" },
  { status: "resolved", label: "Resolved" },
  { status: "dismissed", label: "Dismissed" },
];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// The moderation queue, redesigned to Figma 390:199 "04 — Reported
// Content": Open tab with a live count badge, the reports table (reported
// item + type chip, color-coded reason, reporter identity, relative time,
// inline Resolve/Dismiss), pagination the old page never had, and a row
// click opening the detail drawer with the real reported content and the
// reporter's real explanation. Decisions take real action since the
// founder's moderation rule landed: Remove deletes the reported content
// and notifies everyone involved; Dismiss tells the reporter no action
// was taken. Same three-layer gating as every admin surface.
export default async function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const params = await searchParams;
  const statusParam = getParam(params.status);
  const status: ReportStatus = TABS.some((tab) => tab.status === statusParam)
    ? (statusParam as ReportStatus)
    : "open";
  const page = Number.parseInt(getParam(params.page) ?? "1", 10) || 1;

  const [{ reports, total }, counts] = await Promise.all([
    listReports(status, page),
    getReportCounts(),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / REPORTS_PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : (page - 1) * REPORTS_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * REPORTS_PAGE_SIZE, total);
  const pageHref = (nextPage: number) =>
    `/admin/reports?status=${status}${nextPage > 1 ? `&page=${nextPage}` : ""}`;

  return (
    <>
      <AdminPageHeader title="Reported Content" />
      <div className="flex flex-col gap-6 p-8">
        <nav className="flex flex-wrap gap-2" aria-label="Report status">
          {TABS.map((tab) => (
            <Link
              key={tab.status}
              href={`/admin/reports?status=${tab.status}`}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-[13px] transition-colors ${
                tab.status === status
                  ? "border-accent bg-accent font-semibold text-accent-contrast"
                  : "border-admin-border bg-admin-surface font-medium text-text-muted hover:text-text"
              }`}
            >
              {tab.label}
              {tab.status === "open" && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                    tab.status === status
                      ? "border-accent-contrast/40 bg-canvas text-text"
                      : "border-admin-border text-text-muted"
                  }`}
                >
                  {counts.open}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <ReportsManager reports={reports} />

        <p className="text-xs leading-4 text-text-muted">
          Remove permanently deletes the reported comment or article, resolves every open report on
          it, and notifies the reporters and the author. Dismiss closes only this report and tells
          its reporter that no violation was found. Both are final — a second decision on the same
          report is refused.
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-text-muted">
            Showing {rangeStart}&ndash;{rangeEnd} of {total.toLocaleString("en-US")} report
            {total === 1 ? "" : "s"}
          </p>
          {pageCount > 1 && (
            <nav className="flex items-center gap-2" aria-label="Pagination">
              {page > 1 ? (
                <Link
                  href={pageHref(page - 1)}
                  className="rounded-md border border-admin-border px-3 py-1.5 text-[13px] font-semibold text-text-muted hover:text-text"
                >
                  Previous
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-md border border-admin-border px-3 py-1.5 text-[13px] font-semibold text-text-faint">
                  Previous
                </span>
              )}
              {page < pageCount ? (
                <Link
                  href={pageHref(page + 1)}
                  className="rounded-md bg-accent px-3 py-1.5 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover"
                >
                  Next
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-md border border-admin-border px-3 py-1.5 text-[13px] font-semibold text-text-faint">
                  Next
                </span>
              )}
            </nav>
          )}
        </div>
      </div>
    </>
  );
}
