import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatShortDate } from "@/lib/feed-format";
import { requireStaffPage } from "@/server/admin-auth";
import { listApplications, type VerificationStatus } from "@/server/verification-admin";

export const metadata: Metadata = { title: "Verification queue", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TABS: { status: VerificationStatus; label: string }[] = [
  { status: "pending", label: "Pending" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
];

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminVerificationQueuePage({
  searchParams,
}: PageProps<"/admin/verification">) {
  const staff = await requireStaffPage("/admin/verification");
  if (!staff.ok) notFound();

  const params = await searchParams;
  const statusParam = getParam(params.status);
  const status: VerificationStatus = TABS.some((tab) => tab.status === statusParam)
    ? (statusParam as VerificationStatus)
    : "pending";

  const applications = await listApplications(status);

  return (
    <main className="mx-auto min-h-screen max-w-[820px] bg-canvas px-6 py-10 text-text">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Verification queue</h1>
        <div className="flex gap-4">
          <Link
            href="/admin/verification/categories"
            className="text-sm font-medium text-accent hover:text-accent-hover"
          >
            Categories →
          </Link>
          <Link href="/admin/users" className="text-sm font-medium text-accent hover:text-accent-hover">
            Users →
          </Link>
          <Link href="/admin/monetization" className="text-sm font-medium text-accent hover:text-accent-hover">
            Monetization queue →
          </Link>
          <Link href="/admin/reports" className="text-sm font-medium text-accent hover:text-accent-hover">
            Reports queue →
          </Link>
        </div>
      </div>
      <p className="mt-1 text-sm text-text-muted">Staff-only review of author-verification applications.</p>

      <div className="mt-6 flex gap-2 border-b border-border">
        {TABS.map((tab) => (
          <Link
            key={tab.status}
            href={`/admin/verification?status=${tab.status}`}
            className={`px-3 pb-3 text-sm font-medium transition-colors ${
              tab.status === status
                ? "border-b-2 border-accent text-text"
                : "text-text-muted hover:text-text"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-col divide-y divide-border rounded-card border border-border bg-surface">
        {applications.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-text-muted">No {status} applications.</p>
        )}
        {applications.map((application) => (
          <Link
            key={application.id}
            href={`/admin/verification/${application.id}`}
            className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-surface-hover"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-text">{application.applicantName}</p>
              <p className="text-xs text-text-muted">{application.categoryName ?? application.category}</p>
            </div>
            <span className="shrink-0 text-xs text-text-muted">
              {formatShortDate(new Date(application.createdAt))}
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
