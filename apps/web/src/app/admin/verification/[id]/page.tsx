import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ApplicationDecisionCard } from "@/components/admin/application-decision-card";
import { ArrowLeftIcon, FileTextIcon, ImageIcon, LinkIcon } from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { colorForId, formatShortDate } from "@/lib/feed-format";
import { publicProfileUrl } from "@/lib/public-site";
import { getInitials } from "@/lib/user-display";
import { requireAdminPage } from "@/server/admin-auth";
import { getApplicationDetail } from "@/server/verification-admin";

export const metadata: Metadata = { title: "Application review", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatAccountAge(since: Date) {
  const months = Math.max(
    0,
    Math.floor((Date.now() - since.getTime()) / (1000 * 60 * 60 * 24 * 30.44)),
  );
  if (months < 1) return "Under a month";
  if (months < 12) return `${months} month${months === 1 ? "" : "s"}`;
  const years = Math.floor(months / 12);
  return `${years} year${years === 1 ? "" : "s"}`;
}

// Applicants often paste their portfolio/profile links straight into the
// notes textarea (the apply form says "notes/links"), so the 392:4 frame's
// link row is derived honestly: any URL found in the real notes text.
function extractLinks(notes: string) {
  const matches = notes.match(/\bhttps?:\/\/[^\s<>"')]+|\bwww\.[^\s<>"')]+/g) ?? [];
  return [...new Set(matches)].slice(0, 6).map((raw) => ({
    label: raw.replace(/^https?:\/\//, ""),
    href: raw.startsWith("http") ? raw : `https://${raw}`,
  }));
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  pending: { label: "Pending", className: "border-admin-warning bg-admin-warning/12 text-admin-warning" },
  approved: { label: "Approved", className: "border-accent bg-accent/12 text-accent" },
  rejected: { label: "Rejected", className: "border-admin-danger bg-admin-danger/12 text-admin-danger" },
};

// One application, redesigned to Figma 392:4 "02b — Verification Request
// Detail": applicant card + notes (with links pulled from the real notes
// text) + document tiles on the left, Platform Activity (all real numbers)
// and the Admin Decision card on the right. Same decide endpoint as the
// queue's inline actions; a decided application shows the recorded outcome
// where the decision card would be.
export default async function AdminVerificationDetailPage({
  params,
}: PageProps<"/admin/verification/[id]">) {
  const { id } = await params;
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const detail = await getApplicationDetail(id);
  if (!detail) notFound();
  const { application, documents, stats } = detail;

  const badge = STATUS_BADGE[application.status] ?? STATUS_BADGE.pending;
  const links = extractLinks(application.notes);
  const memberSince = new Date(application.applicantMemberSince);

  return (
    <>
      <AdminPageHeader
        title="Author Request Detail"
        leading={
          <Link
            href="/admin/verification"
            aria-label="Back to the verification queue"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-admin-border bg-admin-surface text-text-muted hover:text-text"
          >
            <ArrowLeftIcon className="size-[18px]" />
          </Link>
        }
        accessory={
          <span className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-bold ${badge.className}`}>
            {badge.label}
          </span>
        }
      />

      <div className="flex flex-col gap-6 p-8 xl:flex-row xl:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <section className="flex flex-col gap-5 rounded-xl border border-admin-border bg-admin-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-4">
                <UserAvatar
                  image={application.applicantImage}
                  name={application.applicantName}
                  initials={getInitials(application.applicantName)}
                  color={colorForId(application.applicantId)}
                  className="size-16 text-[22px]"
                />
                <div className="min-w-0">
                  <p className="truncate text-xl font-bold text-text">
                    {application.applicantCode ? (
                      <a href={publicProfileUrl(application.applicantCode)} target="_blank" rel="noreferrer" className="hover:text-accent">
                        {application.applicantName}
                      </a>
                    ) : (
                      application.applicantName
                    )}
                  </p>
                  <p className="mt-1 truncate text-[13px] text-text-muted">{application.applicantEmail}</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-accent bg-accent/12 px-3 py-1.5 text-xs font-bold text-accent">
                {application.categoryName ?? application.category}
              </span>
            </div>

            <hr className="border-admin-border" />

            <dl className="flex flex-wrap gap-x-10 gap-y-3">
              <div>
                <dt className="text-xs text-text-muted">Applied Date</dt>
                <dd className="mt-1 text-sm font-semibold text-text">
                  {formatShortDate(new Date(application.createdAt))}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Member Since</dt>
                <dd className="mt-1 text-sm font-semibold text-text">{formatShortDate(memberSince)}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-muted">Articles Read</dt>
                <dd className="mt-1 text-sm font-semibold text-text">
                  {stats.articlesRead.toLocaleString("en-US")} Article{stats.articlesRead === 1 ? "" : "s"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="flex flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-6">
            <h2 className="text-lg font-semibold leading-6 text-text">Application Notes</h2>
            <p className="whitespace-pre-wrap text-sm leading-[22px] text-text-muted">{application.notes}</p>
            {links.length > 0 && (
              <>
                <hr className="border-admin-border" />
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {links.map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      target="_blank"
                      rel="noreferrer nofollow"
                      className="flex items-center gap-2 text-[13px] text-text hover:text-accent"
                    >
                      <LinkIcon className="size-4 text-text-muted" />
                      <span className="max-w-[320px] truncate">{link.label}</span>
                    </a>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="flex flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-6">
            <h2 className="text-lg font-semibold leading-6 text-text">Submitted Documents</h2>
            {documents.length === 0 ? (
              <p className="text-sm text-text-muted">No documents attached.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {documents.map((document) => (
                  <div
                    key={document.id}
                    className="flex items-center gap-3 rounded-lg border border-dashed border-admin-border bg-admin-sidebar p-3"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-admin-surface text-text-muted">
                      {document.contentType.startsWith("image/") ? (
                        <ImageIcon className="size-5" />
                      ) : (
                        <FileTextIcon className="size-5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-text">
                        {document.fileName}
                      </span>
                      <span className="block text-[11px] text-text-muted">
                        {formatBytes(document.byteSize)}
                      </span>
                    </span>
                    <a
                      href={`/api/admin/verification/applications/${id}/documents/${document.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 rounded-md border border-admin-border bg-admin-surface px-3 py-1.5 text-xs font-semibold text-text hover:border-accent hover:text-accent"
                    >
                      View
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="flex w-full flex-col gap-6 xl:w-[400px] xl:shrink-0">
          <section className="flex flex-col gap-5 rounded-xl border border-admin-border bg-admin-surface p-6">
            <h2 className="text-lg font-semibold leading-6 text-text">Platform Activity</h2>
            <dl className="flex flex-col gap-3.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-text-muted">Articles Read</dt>
                <dd className="font-semibold text-text">{stats.articlesRead.toLocaleString("en-US")}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-text-muted">Avg. Focus Time</dt>
                <dd className="font-semibold text-text">
                  {stats.articlesRead === 0 ? "—" : `${stats.avgFocusMinutes.toFixed(1)} min`}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-text-muted">Account Age</dt>
                <dd className="font-semibold text-text">{formatAccountAge(memberSince)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-text-muted">Comments Posted</dt>
                <dd className="font-semibold text-text">{stats.commentsPosted.toLocaleString("en-US")}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-text-muted">Bookmarked Items</dt>
                <dd className="font-semibold text-text">{stats.bookmarkedItems.toLocaleString("en-US")}</dd>
              </div>
            </dl>
            <p className="text-[11px] leading-4 text-text-muted">
              Avg. focus time is the average estimated length of the articles they read — time on
              page isn&apos;t tracked.
            </p>
          </section>

          {application.status === "pending" ? (
            <ApplicationDecisionCard applicationId={id} />
          ) : (
            <section className="flex flex-col gap-2 rounded-xl border border-admin-border bg-admin-surface p-6">
              <h2 className="text-lg font-semibold leading-6 text-text">Decision</h2>
              <p className="text-sm font-semibold text-text">
                {application.status === "approved" ? "Approved" : "Rejected"}
                {application.reviewedAt && ` on ${formatShortDate(new Date(application.reviewedAt))}`}
              </p>
              {application.decisionReason && (
                <p className="text-sm text-text-muted">{application.decisionReason}</p>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
