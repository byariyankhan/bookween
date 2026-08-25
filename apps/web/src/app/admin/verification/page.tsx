import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { VerificationRequestActions } from "@/components/admin/verification-request-actions";
import { ShieldCheckIcon } from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { colorForId, formatShortDate } from "@/lib/feed-format";
import { publicProfileUrl } from "@/lib/public-site";
import { getInitials } from "@/lib/user-display";
import { requireAdminPage } from "@/server/admin-auth";
import {
  getVerificationStats,
  listApplications,
  VERIFICATION_QUEUE_PAGE_SIZE,
  type VerificationQueueFilter,
} from "@/server/verification-admin";

export const metadata: Metadata = { title: "Verification Requests", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// The verification queue, redesigned to Figma 390:10 "02 — Verification
// Requests": three stat cards, All/Pending/Approved/Rejected pill tabs,
// one card per application with inline decisions, real pagination.
const TABS: { filter: VerificationQueueFilter; label: string }[] = [
  { filter: "all", label: "All" },
  { filter: "pending", label: "Pending" },
  { filter: "approved", label: "Approved" },
  { filter: "rejected", label: "Rejected" },
];

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-admin-warning/12 text-admin-warning" },
  approved: { label: "Approved", className: "bg-accent/12 text-accent" },
  rejected: { label: "Rejected", className: "bg-admin-danger/12 text-admin-danger" },
};

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function queueHref(filter: VerificationQueueFilter, page?: number) {
  const search = new URLSearchParams();
  if (filter !== "pending") search.set("status", filter);
  if (page && page > 1) search.set("page", String(page));
  const qs = search.toString();
  return `/admin/verification${qs ? `?${qs}` : ""}`;
}

export default async function AdminVerificationQueuePage({
  searchParams,
}: PageProps<"/admin/verification">) {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const params = await searchParams;
  const statusParam = getParam(params.status);
  const filter: VerificationQueueFilter = TABS.some((tab) => tab.filter === statusParam)
    ? (statusParam as VerificationQueueFilter)
    : "pending";
  const page = Number.parseInt(getParam(params.page) ?? "1", 10) || 1;

  const [{ applications, total }, stats] = await Promise.all([
    listApplications(filter, page),
    getVerificationStats(),
  ]);

  const pageCount = Math.max(1, Math.ceil(total / VERIFICATION_QUEUE_PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : (page - 1) * VERIFICATION_QUEUE_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * VERIFICATION_QUEUE_PAGE_SIZE, total);

  return (
    <>
      <AdminPageHeader title="Verification Requests" />
      <div className="flex flex-col gap-6 px-8 py-6">
        <div className="flex flex-col gap-4 md:flex-row">
          <QueueStatCard
            label="Pending Requests"
            value={stats.pending}
            note={stats.pending > 0 ? "Awaiting review" : "All caught up"}
            noteClass={stats.pending > 0 ? "text-admin-warning" : "text-admin-positive"}
          />
          <QueueStatCard
            label="Approved Authors"
            value={stats.approved}
            note="Approved so far"
            noteClass="text-admin-positive"
          />
          <QueueStatCard
            label="Rejected Requests"
            value={stats.rejected}
            note="Declined so far"
            noteClass="text-admin-danger"
          />
        </div>

        <nav className="flex flex-wrap gap-2" aria-label="Filter by status">
          {TABS.map((tab) => (
            <Link
              key={tab.filter}
              href={queueHref(tab.filter)}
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

        <div className="flex flex-col gap-3">
          {applications.length === 0 && (
            <p className="rounded-xl border border-admin-border bg-admin-surface px-4 py-10 text-center text-[13px] text-text-muted">
              No {filter === "all" ? "" : `${filter} `}applications.
            </p>
          )}
          {applications.map((application) => (
            <article
              key={application.id}
              className="flex flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-4 lg:flex-row lg:items-center lg:gap-5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <UserAvatar
                  image={application.applicantImage}
                  name={application.applicantName}
                  initials={getInitials(application.applicantName)}
                  color={colorForId(application.applicantId)}
                  className="size-12 shrink-0 text-[14px]"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="truncate text-[15px] font-semibold text-text">
                      {application.applicantCode ? (
                        <a href={publicProfileUrl(application.applicantCode)} target="_blank" rel="noreferrer" className="hover:text-accent">
                          {application.applicantName}
                        </a>
                      ) : (
                        application.applicantName
                      )}
                    </span>
                    <span className="truncate text-[12px] text-text-muted">{application.applicantEmail}</span>
                    <span aria-hidden className="hidden size-1 rounded-full bg-text-faint sm:inline-block" />
                    <span className="text-[12px] text-text-muted">
                      Applied: {formatShortDate(new Date(application.createdAt))}
                    </span>
                  </p>
                  <p className="truncate text-[13px] text-text-muted">
                    <span className="font-medium text-body">
                      {application.categoryName ?? application.category}
                    </span>
                    {application.notes ? <> — {application.notes}</> : null}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-4">
                <span
                  className={`rounded-md px-2 py-1 text-[12px] font-semibold ${
                    STATUS_BADGE[application.status]?.className ?? "bg-surface-hover text-text-muted"
                  }`}
                >
                  {STATUS_BADGE[application.status]?.label ?? application.status}
                </span>
                <Link
                  href={`/admin/verification/${application.id}`}
                  className="rounded-md border border-text-muted/60 bg-canvas px-3.5 py-2 text-[12px] font-semibold text-text transition-colors hover:border-text"
                >
                  View Details
                </Link>
                {application.status === "pending" && (
                  <VerificationRequestActions applicationId={application.id} />
                )}
              </div>
            </article>
          ))}
        </div>

        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-text-muted">
              Showing {rangeStart}&ndash;{rangeEnd} of {total} request{total === 1 ? "" : "s"}
            </p>
            <div className="flex gap-2">
              <PageLink
                href={queueHref(filter, page - 1)}
                disabled={page <= 1}
                label="Previous"
                primary={false}
              />
              <PageLink
                href={queueHref(filter, page + 1)}
                disabled={page >= pageCount}
                label="Next"
                primary
              />
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function QueueStatCard({
  label,
  value,
  note,
  noteClass,
}: {
  label: string;
  value: number;
  note: string;
  noteClass: string;
}) {
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] leading-[18px] text-text-muted">{label}</h2>
        <span className="flex items-center rounded-lg bg-accent/12 p-2 text-accent">
          <ShieldCheckIcon className="size-[18px]" />
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-[28px] font-bold leading-9 text-text">{value.toLocaleString("en-US")}</p>
        <p className={`text-[11px] font-semibold leading-4 ${noteClass}`}>{note}</p>
      </div>
    </section>
  );
}

function PageLink({
  href,
  disabled,
  label,
  primary,
}: {
  href: string;
  disabled: boolean;
  label: string;
  primary: boolean;
}) {
  if (disabled) {
    return (
      <span className="cursor-not-allowed rounded-md border border-admin-border px-3 py-1.5 text-[12px] font-semibold text-text-faint">
        {label}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
        primary
          ? "bg-accent text-accent-contrast hover:bg-accent-hover"
          : "border border-admin-border text-text-muted hover:text-text"
      }`}
    >
      {label}
    </Link>
  );
}
