import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DecisionActions } from "@/components/admin/decision-actions";
import { formatShortDate } from "@/lib/feed-format";
import { requireStaffPage } from "@/server/admin-auth";
import { getApplicationDetail } from "@/server/verification-admin";

export const metadata: Metadata = { title: "Application review", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

export default async function AdminVerificationDetailPage({
  params,
}: PageProps<"/admin/verification/[id]">) {
  const { id } = await params;
  const staff = await requireStaffPage(`/admin/verification/${id}`);
  if (!staff.ok) notFound();

  const detail = await getApplicationDetail(id);
  if (!detail) notFound();
  const { application, documents } = detail;

  return (
    <main className="mx-auto min-h-screen max-w-[820px] bg-canvas px-6 py-10 text-text">
      <Link href="/admin/verification" className="text-sm text-text-muted hover:text-text">
        ← Back to queue
      </Link>

      <div className="mt-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{application.applicantName}</h1>
          <p className="mt-1 text-sm text-text-muted">
            {application.applicantEmail}
            {application.applicantCode && (
              <>
                {" · "}
                <Link href={`/id/${application.applicantCode}`} className="text-accent hover:underline">
                  View profile
                </Link>
              </>
            )}
          </p>
        </div>
        <span className="rounded-pill border border-border px-3 py-1 text-xs font-semibold uppercase text-text-muted">
          {application.status}
        </span>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-4 rounded-card border border-border bg-surface p-4 text-sm">
        <div>
          <dt className="text-text-muted">Category</dt>
          <dd className="mt-0.5 font-semibold">{application.categoryName ?? application.category}</dd>
        </div>
        <div>
          <dt className="text-text-muted">Submitted</dt>
          <dd className="mt-0.5 font-semibold">{formatShortDate(new Date(application.createdAt))}</dd>
        </div>
      </dl>

      <div className="mt-4">
        <h2 className="text-sm font-semibold text-text-muted">Applicant notes</h2>
        <p className="mt-2 whitespace-pre-wrap rounded-card border border-border bg-surface p-4 text-sm text-body">
          {application.notes}
        </p>
      </div>

      <div className="mt-4">
        <h2 className="text-sm font-semibold text-text-muted">Documents</h2>
        {documents.length === 0 ? (
          <p className="mt-2 text-sm text-text-muted">No documents attached.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {documents.map((document) => (
              <li key={document.id}>
                <a
                  href={`/api/admin/verification/applications/${id}/documents/${document.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-control border border-border bg-surface px-3.5 py-2.5 text-sm text-accent hover:bg-surface-hover"
                >
                  <span className="truncate">{document.fileName}</span>
                  <span className="shrink-0 text-xs text-text-muted">{formatBytes(document.byteSize)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      {application.status === "pending" ? (
        <DecisionActions applicationId={id} />
      ) : (
        <div className="mt-6 rounded-card border border-border bg-surface p-4 text-sm">
          <p className="font-semibold">
            {application.status === "approved" ? "Approved" : "Rejected"}
            {application.reviewedAt && ` on ${formatShortDate(new Date(application.reviewedAt))}`}
          </p>
          {application.decisionReason && (
            <p className="mt-1 text-text-muted">{application.decisionReason}</p>
          )}
        </div>
      )}
    </main>
  );
}
