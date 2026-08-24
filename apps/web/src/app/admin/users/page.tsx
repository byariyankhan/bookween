import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { UserStatusActions } from "@/components/admin/user-status-actions";
import { formatShortDate } from "@/lib/feed-format";
import { requireStaffPage } from "@/server/admin-auth";
import { listAdminUsers } from "@/server/user-admin";

export const metadata: Metadata = { title: "Users", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const ROLE_TABS = [
  { value: undefined, label: "All" },
  { value: "reader" as const, label: "Readers" },
  { value: "writer" as const, label: "Writers" },
  { value: "staff" as const, label: "Staff" },
];

const STATUS_TABS = [
  { value: undefined, label: "Any status" },
  { value: "active" as const, label: "Active" },
  { value: "suspended" as const, label: "Suspended" },
];

// Staff-only user management: real server-side search, filtering and
// pagination, plus suspend/reinstate. Deliberately read-only otherwise —
// staff role changes still go through the database on purpose.
export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const staff = await requireStaffPage("/admin/users");
  if (!staff.ok) notFound();

  const params = await searchParams;
  const query = getParam(params.q)?.trim() || undefined;
  const roleParam = getParam(params.role);
  const statusParam = getParam(params.status);
  const role = ROLE_TABS.some((tab) => tab.value === roleParam)
    ? (roleParam as "reader" | "writer" | "staff" | undefined)
    : undefined;
  const status = statusParam === "active" || statusParam === "suspended" ? statusParam : undefined;
  const page = Number.parseInt(getParam(params.page) ?? "1", 10) || 1;

  const { users, total, pageCount } = await listAdminUsers({ query, role, status, page });

  const linkFor = (next: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    const merged = { q: query, role, status, page: String(page), ...next };
    for (const [key, value] of Object.entries(merged)) {
      if (value && value !== "1") search.set(key, value);
    }
    const qs = search.toString();
    return `/admin/users${qs ? `?${qs}` : ""}`;
  };

  return (
    <main className="mx-auto min-h-screen max-w-[1100px] bg-canvas px-6 py-10 text-text">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Users</h1>
        <div className="flex gap-4">
          <Link href="/admin/verification" className="text-sm font-medium text-accent hover:text-accent-hover">
            Verification queue →
          </Link>
          <Link href="/admin/monetization" className="text-sm font-medium text-accent hover:text-accent-hover">
            Monetization queue →
          </Link>
        </div>
      </div>
      <p className="mt-1 text-sm text-text-muted">
        {total.toLocaleString("en-US")} account{total === 1 ? "" : "s"}. Suspending signs the
        account out everywhere and blocks sign-in until it&apos;s reinstated.
      </p>

      <form method="get" className="mt-6 flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={query ?? ""}
          placeholder="Search name or email…"
          className="h-10 flex-1 rounded-control border border-border bg-input px-4 text-sm text-text outline-none focus:border-accent"
        />
        {role && <input type="hidden" name="role" value={role} />}
        {status && <input type="hidden" name="status" value={status} />}
        <button type="submit" className="btn-primary h-10 rounded-pill px-5 text-sm font-semibold text-accent-contrast">
          Search
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-4">
        <nav className="flex gap-2" aria-label="Filter by role">
          {ROLE_TABS.map((tab) => (
            <Link
              key={tab.label}
              href={linkFor({ role: tab.value, page: undefined })}
              className={`rounded-pill px-3 py-1.5 text-xs font-medium transition-colors ${
                tab.value === role ? "bg-accent text-accent-contrast" : "border border-border text-text-muted hover:text-text"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <nav className="flex gap-2" aria-label="Filter by status">
          {STATUS_TABS.map((tab) => (
            <Link
              key={tab.label}
              href={linkFor({ status: tab.value, page: undefined })}
              className={`rounded-pill px-3 py-1.5 text-xs font-medium transition-colors ${
                tab.value === status ? "bg-accent text-accent-contrast" : "border border-border text-text-muted hover:text-text"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="mt-6 space-y-3">
        {users.length === 0 ? (
          <p className="rounded-card border border-border bg-surface px-4 py-8 text-center text-sm text-text-muted">
            No accounts match these filters.
          </p>
        ) : (
          users.map((user) => (
            <section key={user.id} className="rounded-card border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-base font-semibold">
                    {user.code ? (
                      <Link href={`/id/${user.code}`} className="hover:text-accent">
                        {user.name}
                      </Link>
                    ) : (
                      user.name
                    )}
                    {user.role === "staff" && (
                      <span className="rounded-pill bg-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase text-gold">
                        Staff
                      </span>
                    )}
                    {user.verifiedCategory && (
                      <span className="rounded-pill bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase text-accent">
                        {user.verifiedCategoryName ?? user.verifiedCategory}
                      </span>
                    )}
                    {user.monetized && (
                      <span className="rounded-pill bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase text-accent">
                        Monetized
                      </span>
                    )}
                    <span
                      className={`rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase ${
                        user.status === "suspended" ? "bg-error/15 text-error" : "bg-surface-hover text-text-muted"
                      }`}
                    >
                      {user.status}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-text-muted">
                    {user.email} · joined {formatShortDate(user.createdAt)} ·{" "}
                    {user.articleCount.toLocaleString("en-US")} article
                    {user.articleCount === 1 ? "" : "s"} ·{" "}
                    {user.followerCount.toLocaleString("en-US")} follower
                    {user.followerCount === 1 ? "" : "s"}
                  </p>
                  {user.status === "suspended" && user.statusReason && (
                    <p className="mt-2 rounded-control bg-canvas px-3 py-2 text-xs text-text-muted">
                      Reason: {user.statusReason}
                    </p>
                  )}
                </div>

                {user.role !== "staff" && user.id !== staff.userId && (
                  <UserStatusActions userId={user.id} userName={user.name} status={user.status} />
                )}
              </div>
            </section>
          ))
        )}
      </div>

      {pageCount > 1 && (
        <nav className="mt-6 flex items-center justify-between" aria-label="Pagination">
          <Link
            href={linkFor({ page: String(Math.max(1, page - 1)) })}
            aria-disabled={page === 1}
            className={`rounded-pill border border-border px-4 py-2 text-sm ${page === 1 ? "pointer-events-none opacity-40" : "hover:bg-surface-hover"}`}
          >
            ← Previous
          </Link>
          <span className="text-sm text-text-muted">
            Page {page} of {pageCount}
          </span>
          <Link
            href={linkFor({ page: String(Math.min(pageCount, page + 1)) })}
            aria-disabled={page === pageCount}
            className={`rounded-pill border border-border px-4 py-2 text-sm ${page === pageCount ? "pointer-events-none opacity-40" : "hover:bg-surface-hover"}`}
          >
            Next →
          </Link>
        </nav>
      )}
    </main>
  );
}
