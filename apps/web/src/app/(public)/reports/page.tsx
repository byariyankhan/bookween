import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MobilePageHeader } from "@/components/layout/mobile-page-header";
import { Navbar } from "@/components/navigation/navbar";
import { formatRelativeTime } from "@/lib/feed-format";
import { REVIEW_TURNAROUND } from "@/lib/review-sla";
import { auth } from "@/server/auth";
import {
  getModerationNoticesForUser,
  getReportsForUser,
  type ModerationNotice,
  type UserReportItem,
} from "@/server/user-reports";

export const metadata: Metadata = {
  title: "My Reports",
  description: "The reports you've filed on Bookween and what happened to each of them.",
};

export const dynamic = "force-dynamic";

// The full story behind a report-outcome notification — clicking one lands
// here (see notificationHref). Every report the caller filed, with its live
// status and outcome in full (the notification row can only fit a truncated
// line), plus any moderation actions taken on their own content.
const STATUS_META: Record<
  UserReportItem["status"],
  { chip: string; chipClass: string; outcome: string }
> = {
  open: {
    chip: "Under review",
    chipClass: "bg-amber-400/10 text-amber-400",
    outcome: `Our team hasn't reviewed this report yet — they usually reply within ${REVIEW_TURNAROUND}, and you'll get a notification once they do.`,
  },
  resolved: {
    chip: "Action taken",
    chipClass: "bg-accent/12 text-accent",
    outcome: "We reviewed this report and removed the reported content.",
  },
  dismissed: {
    chip: "No violation found",
    chipClass: "bg-surface text-text-muted",
    outcome: "We reviewed this report and didn't find a violation, so no action was taken.",
  },
};

function ReportCard({ report }: { report: UserReportItem }) {
  const meta = STATUS_META[report.status];
  return (
    <li className="rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-canvas px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
          {report.targetType === "article" ? "Article" : "Comment"}
        </span>
        <span className="text-[13px] font-semibold text-text">{report.reason}</span>
        <span className={`ml-auto rounded-md px-2 py-1 text-[11px] font-semibold ${meta.chipClass}`}>
          {meta.chip}
        </span>
      </div>

      {report.targetLabel ? (
        <p className="mt-3 text-[13px] leading-5 text-text-muted">
          Reported: {report.targetHref ? (
            <Link href={report.targetHref} className="font-medium text-accent hover:text-accent-hover">
              {report.targetLabel}
            </Link>
          ) : (
            report.targetLabel
          )}
        </p>
      ) : (
        <p className="mt-3 text-[13px] leading-5 text-text-muted">
          The reported {report.targetType} is no longer on Bookween.
        </p>
      )}

      <p className="mt-2 whitespace-pre-line text-[13px] leading-5 text-body">
        Your note: {report.details}
      </p>

      <p className="mt-3 text-[13px] leading-5 text-text">{meta.outcome}</p>
      <p className="mt-2 text-[11px] text-text-muted">
        Filed {formatRelativeTime(report.createdAt)}
        {report.resolvedAt ? ` · Decided ${formatRelativeTime(report.resolvedAt)}` : ""}
      </p>
    </li>
  );
}

function ReportsContent({
  reports,
  notices,
}: {
  reports: UserReportItem[];
  notices: ModerationNotice[];
}) {
  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="text-[15px] font-semibold text-text">Reports you filed</h2>
        {reports.length === 0 ? (
          <p className="mt-3 text-[13px] leading-5 text-text-muted">
            You haven&apos;t reported anything. When you report an article or a comment, it shows up
            here with its review status — and you&apos;ll be notified of the outcome either way.
          </p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {reports.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </ul>
        )}
      </section>

      {notices.length > 0 && (
        <section>
          <h2 className="text-[15px] font-semibold text-text">Actions on your content</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {notices.map((notice) => (
              <li key={notice.id} className="rounded-2xl border border-border bg-surface p-5">
                <p className="text-[13px] leading-5 text-text">
                  Your content was removed after review for violating our community guidelines.
                </p>
                {notice.excerpt && (
                  <p className="mt-2 text-[13px] italic leading-5 text-text-muted">
                    &ldquo;{notice.excerpt}&rdquo;
                  </p>
                )}
                <p className="mt-2 text-[11px] text-text-muted">
                  {formatRelativeTime(notice.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default async function MyReportsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const [reports, notices] = await Promise.all([
    getReportsForUser(session.user.id),
    getModerationNoticesForUser(session.user.id),
  ]);

  return (
    <>
      <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 md:hidden">
        <MobilePageHeader title="My Reports" fallbackHref="/" />
        <main className="px-5 pt-6">
          <ReportsContent reports={reports} notices={notices} />
        </main>
      </div>
      <div className="hidden min-h-screen bg-canvas md:block">
        <Navbar hideSearch />
        <main className="mx-auto max-w-[760px] px-8 py-16">
          <h1 className="text-3xl font-bold text-text">My Reports</h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-text-muted">
            Everything you&apos;ve reported, and what our review decided.
          </p>
          <div className="mt-10">
            <ReportsContent reports={reports} notices={notices} />
          </div>
        </main>
      </div>
    </>
  );
}
