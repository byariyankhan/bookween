"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { colorForId, formatRelativeTime } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";

export type ReportRow = {
  id: string;
  targetType: "article" | "comment" | "conversation";
  reason: string;
  details: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: Date;
  reporterId: string;
  reporterName: string;
  reporterEmail: string;
  reporterImage: string | null;
  targetHref: string | null;
  targetLabel: string;
  targetExcerpt: string;
};

// The 390:199 reports table + right detail drawer. A row click opens the
// drawer with the real reported content and the reporter's real
// explanation. Decisions are real actions now: Remove DELETES the reported
// comment/article (cascade + images), resolves every open report on it,
// and notifies the reporters and the author; Dismiss closes just this
// report and tells its reporter no action was taken. The route
// re-validates the admin session and refuses a double-decision with a 409.
export function ReportsManager({ reports }: { reports: ReportRow[] }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selected = reports.find((report) => report.id === selectedId) ?? null;

  async function decide(reportId: string, action: "remove" | "dismiss") {
    if (action === "remove") {
      const target = reports.find((report) => report.id === reportId);
      const what = target?.targetType === "article" ? "article" : "comment";
      // A conversation has nothing to delete — the endpoint refuses it too.
      if (target?.targetType === "conversation") return;
      const confirmed = window.confirm(
        `Delete this reported ${what}? It's removed permanently, every open report on it is resolved, and the reporters and the author are notified. This can't be undone.`,
      );
      if (!confirmed) return;
    }
    setSubmitting(`${reportId}:${action}`);
    setError(null);
    const response = await fetch(`/api/admin/reports/${reportId}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setSubmitting(null);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Something went wrong — try again.");
      return;
    }
    setSelectedId(null);
    router.refresh();
  }

  const reasonChipClass = (reason: string) => {
    const lower = reason.toLowerCase();
    if (lower.includes("harassment") || lower.includes("hate")) {
      return "bg-admin-danger/12 text-admin-danger";
    }
    if (lower.includes("copyright") || lower.includes("false")) {
      return "bg-admin-warning/12 text-admin-warning";
    }
    return "bg-admin-border text-text-muted";
  };

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      <div className="min-w-0 flex-1 overflow-x-auto rounded-2xl border border-admin-border bg-admin-surface">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <thead>
            <tr className="border-b border-admin-border text-[13px] font-semibold text-text-muted">
              <th scope="col" className="py-3.5 pl-5 pr-4 font-semibold">Reported Item</th>
              <th scope="col" className="w-[130px] py-3.5 pr-4 font-semibold">Reason</th>
              <th scope="col" className="w-[190px] py-3.5 pr-4 font-semibold">Reporter</th>
              <th scope="col" className="w-[110px] py-3.5 pr-4 font-semibold">Reported at</th>
              <th scope="col" className="w-[160px] py-3.5 pr-5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {reports.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-[13px] text-text-muted">
                  No reports here.
                </td>
              </tr>
            )}
            {reports.map((report) => (
              <tr
                key={report.id}
                onClick={() => {
                  setSelectedId(report.id);
                  setError(null);
                }}
                className={`cursor-pointer border-b border-admin-border align-top last:border-0 ${
                  report.id === selectedId ? "bg-accent/8" : "hover:bg-admin-sidebar/60"
                }`}
              >
                <td className="max-w-0 py-3.5 pl-5 pr-4">
                  <p className="truncate text-[13px] font-semibold text-text">{report.targetLabel}</p>
                  <span
                    className={`mt-1.5 inline-flex rounded-md px-2 py-1 text-[11px] font-semibold ${
                      report.targetType === "article"
                        ? "bg-accent/12 text-text-muted"
                        : "bg-admin-border text-text-muted"
                    }`}
                  >
                    {report.targetType === "article"
                      ? "Article"
                      : report.targetType === "conversation"
                        ? "Conversation"
                        : "Comment"}
                  </span>
                </td>
                <td className="py-4 pr-4">
                  <span
                    className={`inline-flex rounded-md px-2 py-1 text-[11px] font-semibold ${reasonChipClass(report.reason)}`}
                  >
                    {report.reason}
                  </span>
                </td>
                <td className="py-3.5 pr-4">
                  <span className="flex items-center gap-2.5">
                    <UserAvatar
                      image={report.reporterImage}
                      name={report.reporterName}
                      initials={getInitials(report.reporterName)}
                      color={colorForId(report.reporterId)}
                      className="size-9 text-[13px]"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-text">
                        {report.reporterName}
                      </span>
                      <span className="block truncate text-[11px] text-text-muted">
                        {report.reporterEmail}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="py-4 pr-4 text-[13px] text-body">
                  {formatRelativeTime(report.createdAt)}
                </td>
                <td className="py-3.5 pr-5" onClick={(event) => event.stopPropagation()}>
                  {report.status === "open" ? (
                    <span className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={submitting !== null}
                        onClick={() => void decide(report.id, "remove")}
                        className="rounded-lg border border-admin-danger/60 bg-canvas px-2.5 py-1.5 text-[11px] font-semibold text-admin-danger hover:bg-admin-danger/10 disabled:opacity-60"
                      >
                        {submitting === `${report.id}:remove` ? "…" : "Remove"}
                      </button>
                      <button
                        type="button"
                        disabled={submitting !== null}
                        onClick={() => void decide(report.id, "dismiss")}
                        className="rounded-lg border border-text-muted/50 bg-canvas px-2.5 py-1.5 text-[11px] font-semibold text-text-muted hover:text-text disabled:opacity-60"
                      >
                        {submitting === `${report.id}:dismiss` ? "…" : "Dismiss"}
                      </button>
                    </span>
                  ) : (
                    <span className="block text-right text-[12px] capitalize text-text-muted">
                      {report.status}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {error && <p className="px-5 py-3 text-[13px] text-admin-danger">{error}</p>}
      </div>

      {selected && (
        <aside className="flex w-full flex-col gap-4 rounded-2xl border border-admin-border bg-admin-surface p-6 xl:w-[400px] xl:shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-text">
                #{selected.id.slice(-8).toUpperCase()}
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                {selected.reporterName} · {formatRelativeTime(selected.createdAt)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="shrink-0 rounded-lg border border-admin-border bg-admin-sidebar px-3 py-1.5 text-[11px] font-semibold text-text hover:text-accent"
            >
              Close
            </button>
          </div>

          <section>
            <h3 className="text-[13px] font-semibold text-text">Reported content</h3>
            <p className="mt-1.5 whitespace-pre-line text-[13px] leading-[21px] text-text-muted">
              {selected.targetExcerpt}
            </p>
            {selected.targetHref && (
              // Plain anchor, not next/link — this is an absolute URL onto
              // the public site (the dashboard runs on its own host), same
              // convention as the admin user-name profile links.
              <a
                href={selected.targetHref}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-[12px] font-semibold text-accent hover:text-accent-hover"
              >
                Open the reported {selected.targetType} →
              </a>
            )}
          </section>

          <section>
            <h3 className="text-[13px] font-semibold text-text">Reporter&apos;s explanation</h3>
            <p className="mt-1.5 whitespace-pre-line text-[13px] leading-[21px] text-text-muted">
              {selected.details}
            </p>
          </section>

          <hr className="border-admin-border" />

          <div className="flex items-center justify-between gap-3">
            <span
              className={`rounded-md px-2 py-1 text-[11px] font-semibold capitalize ${
                selected.status === "open"
                  ? "bg-admin-warning/12 text-admin-warning"
                  : selected.status === "resolved"
                    ? "bg-accent/12 text-admin-positive"
                    : "bg-admin-border text-text-muted"
              }`}
            >
              {selected.status}
            </span>
            {selected.status === "open" && (
              <span className="flex gap-2">
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => void decide(selected.id, "dismiss")}
                  className="rounded-lg border border-admin-border px-3.5 py-2 text-[12px] font-semibold text-text hover:bg-admin-sidebar disabled:opacity-60"
                >
                  Dismiss
                </button>
                {/* A reported conversation has no content to remove: the
                    real action against someone using messages to harass is
                    suspending the account, and deleting the thread would
                    destroy the reporter\'s own evidence. The endpoint
                    refuses it too — this is the button not lying about it. */}
                {selected.targetType === "conversation" ? (
                  <a
                    href="/admin/users"
                    className="rounded-lg border border-admin-border px-3.5 py-2 text-[12px] font-semibold text-text hover:bg-admin-sidebar"
                  >
                    Act on the account →
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={submitting !== null}
                    onClick={() => void decide(selected.id, "remove")}
                    className="rounded-lg bg-admin-danger px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-admin-danger/85 disabled:opacity-60"
                  >
                    Remove {selected.targetType}
                  </button>
                )}
              </span>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
