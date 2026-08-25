import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import {
  ClockIcon,
  FileTextIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { requireAdminPage } from "@/server/admin-auth";
import {
  AUDIT_PAGE_SIZE,
  getAuditStats,
  listAuditEvents,
  type AuditFilter,
} from "@/server/audit-admin";

export const metadata: Metadata = { title: "Audit Log", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TABS: { filter: AuditFilter; label: string }[] = [
  { filter: "all", label: "All" },
  { filter: "admin", label: "Admin" },
  { filter: "user", label: "User" },
  { filter: "denied", label: "Access denied" },
];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const ACTION_LABEL: Record<string, string> = {
  submitted: "Application submitted",
  document_uploaded: "Document uploaded",
  document_viewed: "Document viewed",
  approved: "Application approved",
  rejected: "Application rejected",
  access_denied: "Admin access denied",
};

const CATEGORY_CHIP: Record<string, { label: string; className: string }> = {
  admin: { label: "Admin", className: "bg-[#3182ce]/15 text-[#5ea3e0]" },
  user: { label: "User", className: "bg-admin-warning/12 text-admin-warning" },
  denied: { label: "Denied", className: "bg-admin-danger/12 text-admin-danger" },
};

function formatTimestamp(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// The Audit Log screen (Figma 478:212), built on the one real event log
// this app keeps: verificationAuditLog (0029, append-only). The frame
// imagines platform-wide events with IPs and system crons — none of that
// is recorded, so this page shows exactly what is: every verification
// workflow event, categorized Admin/User/Access-denied, with the stored
// detail text instead of an invented Status column. The footnote says
// plainly what isn't audit-logged yet.
export default async function AdminAuditLogPage({ searchParams }: PageProps<"/admin/audit">) {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const params = await searchParams;
  const filterParam = getParam(params.filter);
  const filter: AuditFilter = TABS.some((tab) => tab.filter === filterParam)
    ? (filterParam as AuditFilter)
    : "all";
  const page = Number.parseInt(getParam(params.page) ?? "1", 10) || 1;

  const [{ events, total }, stats] = await Promise.all([
    listAuditEvents(filter, page),
    getAuditStats(),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : (page - 1) * AUDIT_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * AUDIT_PAGE_SIZE, total);
  const pageHref = (nextPage: number) =>
    `/admin/audit?filter=${filter}${nextPage > 1 ? `&page=${nextPage}` : ""}`;

  return (
    <>
      <AdminPageHeader title="Audit Log" />
      <div className="flex flex-col gap-6 p-8">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Events"
            value={stats.total}
            note="Verification workflow"
            noteClass="text-text-muted"
            icon={<FileTextIcon className="size-[18px]" />}
          />
          <StatCard
            label="Admin Actions"
            value={stats.admin}
            note="Decisions + document views"
            noteClass="text-text-muted"
            icon={<ShieldCheckIcon className="size-[18px]" />}
          />
          <StatCard
            label="User Events"
            value={stats.user}
            note="Applications + uploads"
            noteClass="text-text-muted"
            icon={<UsersIcon className="size-[18px]" />}
          />
          <StatCard
            label="Access Denied"
            value={stats.denied}
            note={stats.denied === 0 ? "No denied attempts" : "Non-admin probes blocked"}
            noteClass={stats.denied === 0 ? "text-admin-positive" : "text-admin-danger"}
            icon={<ClockIcon className="size-[18px]" />}
          />
        </div>

        <nav className="flex flex-wrap gap-2" aria-label="Event category">
          {TABS.map((tab) => (
            <Link
              key={tab.filter}
              href={`/admin/audit?filter=${tab.filter}`}
              className={`rounded-lg border px-4 py-2 text-[13px] transition-colors ${
                tab.filter === filter
                  ? "border-accent bg-accent font-semibold text-accent-contrast"
                  : "border-admin-border bg-admin-surface font-medium text-text-muted hover:text-text"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>

        <div className="overflow-x-auto rounded-2xl border border-admin-border bg-admin-surface">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead>
              <tr className="border-b border-admin-border text-[13px] font-semibold text-text-muted">
                <th scope="col" className="w-[170px] py-3.5 pl-5 pr-4 font-semibold">Timestamp</th>
                <th scope="col" className="w-[90px] py-3.5 pr-4 font-semibold">Type</th>
                <th scope="col" className="w-[200px] py-3.5 pr-4 font-semibold">Actor</th>
                <th scope="col" className="py-3.5 pr-4 font-semibold">Event</th>
                <th scope="col" className="w-[110px] py-3.5 pr-5 text-right font-semibold">Application</th>
              </tr>
            </thead>
            <tbody>
              {events.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-[13px] text-text-muted">
                    No events in this category yet.
                  </td>
                </tr>
              )}
              {events.map((event) => (
                <tr key={event.id} className="border-b border-admin-border align-top last:border-0">
                  <td className="py-4 pl-5 pr-4 font-mono text-[12px] text-text-muted">
                    {formatTimestamp(event.createdAt)}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span
                      className={`inline-flex rounded-md px-2 py-1 text-[11px] font-semibold ${CATEGORY_CHIP[event.category].className}`}
                    >
                      {CATEGORY_CHIP[event.category].label}
                    </span>
                  </td>
                  <td className="max-w-0 truncate py-4 pr-4 text-[13px] font-semibold text-text">
                    {event.actorLabel}
                  </td>
                  <td className="py-4 pr-4 text-[13px] text-body">
                    {ACTION_LABEL[event.action] ?? event.action}
                    {event.applicantName && (
                      <span className="text-text-muted"> — {event.applicantName}</span>
                    )}
                    {event.detail && (
                      <span className="mt-0.5 block truncate text-[11px] text-text-muted">
                        {event.detail}
                      </span>
                    )}
                  </td>
                  <td className="py-4 pr-5 text-right">
                    {event.applicationId ? (
                      <Link
                        href={`/admin/verification/${event.applicationId}`}
                        className="text-[12px] font-semibold text-accent hover:text-accent-hover"
                      >
                        View →
                      </Link>
                    ) : (
                      <span className="text-[12px] text-text-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-text-muted">
            Showing {rangeStart}&ndash;{rangeEnd} of {total.toLocaleString("en-US")} event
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

        <p className="text-xs leading-4 text-text-muted">
          Only the verification workflow keeps an append-only event log today. Report resolutions,
          ticket closes, monetization decisions, and suspensions record who did them and when on the
          row itself, but not as replayable events — extending the audit trail to those actions is
          backend work, not a display change.
        </p>
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  note,
  noteClass,
  icon,
}: {
  label: string;
  value: number;
  note: string;
  noteClass: string;
  icon: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] leading-[18px] text-text-muted">{label}</h2>
        <span className="flex items-center rounded-lg bg-accent/12 p-2 text-accent">{icon}</span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-[28px] font-bold leading-9 text-text">{value.toLocaleString("en-US")}</p>
        <p className={`text-xs font-medium leading-4 ${noteClass}`}>{note}</p>
      </div>
    </section>
  );
}
