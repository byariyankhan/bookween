import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { UsersFilters } from "@/components/admin/users-filters";
import { UserStatusActions } from "@/components/admin/user-status-actions";
import { UserAvatar } from "@/components/ui/user-avatar";
import { colorForId, formatShortDate } from "@/lib/feed-format";
import { isOnline } from "@/lib/presence";
import { getInitials } from "@/lib/user-display";
import { requireAdminPage } from "@/server/admin-auth";
import { ADMIN_USERS_PAGE_SIZE, listAdminUsers } from "@/server/user-admin";

export const metadata: Metadata = { title: "Users", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// User management, redesigned to Figma 478:658 "07 — Users": Role/Status
// dropdown filters, the rounded table (avatar + presence dot, joined date,
// article/follower counts, tag badges), numbered pagination. Search lives
// in the page header (the shared header's box posts here). Same real
// server-side search/filter/pagination and suspend/reinstate as before —
// only the presentation changed.
export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const params = await searchParams;
  const query = getParam(params.q)?.trim() || undefined;
  const roleParam = getParam(params.role);
  const statusParam = getParam(params.status);
  const role =
    roleParam === "reader" || roleParam === "writer" || roleParam === "staff" ? roleParam : undefined;
  const status = statusParam === "active" || statusParam === "suspended" ? statusParam : undefined;
  const page = Number.parseInt(getParam(params.page) ?? "1", 10) || 1;

  const { users, total, pageCount } = await listAdminUsers({ query, role, status, page });

  const linkFor = (nextPage: number) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (role) search.set("role", role);
    if (status) search.set("status", status);
    if (nextPage > 1) search.set("page", String(nextPage));
    const qs = search.toString();
    return `/admin/users${qs ? `?${qs}` : ""}`;
  };

  // The frame's 1 2 3 … 14 strip, kept honest at any page count: first,
  // last, and the current page's neighbours, with one ellipsis per gap.
  const pageNumbers: (number | "gap")[] = [];
  for (let n = 1; n <= pageCount; n += 1) {
    if (n === 1 || n === pageCount || Math.abs(n - page) <= 1) {
      pageNumbers.push(n);
    } else if (pageNumbers[pageNumbers.length - 1] !== "gap") {
      pageNumbers.push("gap");
    }
  }

  const rangeStart = total === 0 ? 0 : (page - 1) * ADMIN_USERS_PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * ADMIN_USERS_PAGE_SIZE, total);

  return (
    <>
      <AdminPageHeader title="Users" />
      <div className="flex flex-col gap-5 px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <UsersFilters role={role} status={status} query={query} />
          <p className="text-[13px] text-text-muted">
            Page {Math.min(page, pageCount)} of {pageCount} &middot; {ADMIN_USERS_PAGE_SIZE} per page
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-admin-border bg-admin-surface">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead>
              <tr className="border-b border-admin-border text-[13px] font-semibold text-text-muted">
                <th scope="col" className="py-3.5 pl-5 pr-4 font-semibold">Name</th>
                <th scope="col" className="py-3.5 pr-4 font-semibold">Email</th>
                <th scope="col" className="w-[110px] py-3.5 pr-4 font-semibold">Joined</th>
                <th scope="col" className="w-[80px] py-3.5 pr-4 font-semibold">Articles</th>
                <th scope="col" className="w-[90px] py-3.5 pr-4 font-semibold">Followers</th>
                <th scope="col" className="w-[240px] py-3.5 pr-4 font-semibold">Tags</th>
                <th scope="col" className="w-[110px] py-3.5 pr-5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-[13px] text-text-muted">
                    No accounts match these filters.
                  </td>
                </tr>
              )}
              {users.map((user) => (
                <tr key={user.id} className="border-b border-admin-border align-top last:border-0">
                  <td className="max-w-0 truncate py-3.5 pl-5 pr-4">
                    <span className="flex items-center gap-2.5">
                      <UserAvatar
                        image={user.image}
                        name={user.name}
                        initials={getInitials(user.name)}
                        color={colorForId(user.id)}
                        isOnline={isOnline(user.lastSeenAt)}
                        className="size-7 text-[10px]"
                      />
                      <span className="min-w-0 truncate text-[13px] font-semibold text-text">
                        {user.code ? (
                          <Link href={`/id/${user.code}`} className="hover:text-accent">
                            {user.name}
                          </Link>
                        ) : (
                          user.name
                        )}
                      </span>
                    </span>
                  </td>
                  <td className="max-w-0 truncate py-4 pr-4 text-[13px] text-text-muted">{user.email}</td>
                  <td className="py-4 pr-4 text-[13px] text-text-muted">{formatShortDate(user.createdAt)}</td>
                  <td className="py-4 pr-4 text-[13px] text-text-muted">
                    {user.articleCount.toLocaleString("en-US")}
                  </td>
                  <td className="py-4 pr-4 text-[13px] text-text-muted">
                    {user.followerCount.toLocaleString("en-US")}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span className="flex flex-wrap gap-1">
                      <Tag
                        label={user.verifiedCategory ? "Writer" : "Reader"}
                        className={
                          user.verifiedCategory
                            ? "bg-accent/12 text-accent"
                            : "bg-[#3182ce]/15 text-[#5ea3e0]"
                        }
                      />
                      {user.role === "staff" && (
                        <Tag label="Staff" className="bg-gold/15 text-gold" />
                      )}
                      {user.verifiedCategory && (
                        <Tag
                          label={user.verifiedCategoryName ?? "Verified"}
                          className="bg-accent/12 text-accent"
                        />
                      )}
                      {user.monetized && (
                        <Tag label="Monetized" className="bg-admin-warning/12 text-admin-warning" />
                      )}
                      {user.status === "suspended" && (
                        <Tag label="Suspended" className="bg-admin-danger/12 text-admin-danger" />
                      )}
                    </span>
                    {user.status === "suspended" && user.statusReason && (
                      <p className="mt-1.5 max-w-[220px] text-[11px] leading-4 text-text-muted">
                        Reason: {user.statusReason}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 pr-5">
                    <div className="flex justify-end">
                      {user.role === "staff" ? (
                        <span className="text-[12px] text-text-muted">&mdash;</span>
                      ) : (
                        <UserStatusActions userId={user.id} userName={user.name} status={user.status} />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-text-muted">
            Showing {rangeStart}&ndash;{rangeEnd} of {total.toLocaleString("en-US")} user
            {total === 1 ? "" : "s"}
          </p>
          {pageCount > 1 && (
            <nav className="flex items-center gap-2" aria-label="Pagination">
              {page > 1 ? (
                <Link
                  href={linkFor(page - 1)}
                  className="rounded-md border border-admin-border px-3 py-1.5 text-[13px] font-semibold text-text-muted hover:text-text"
                >
                  Previous
                </Link>
              ) : (
                <span className="cursor-not-allowed rounded-md border border-admin-border px-3 py-1.5 text-[13px] font-semibold text-text-faint">
                  Previous
                </span>
              )}
              {pageNumbers.map((entry, index) =>
                entry === "gap" ? (
                  <span key={`gap-${index}`} className="px-1 text-[13px] font-semibold text-text-muted">
                    &hellip;
                  </span>
                ) : (
                  <Link
                    key={entry}
                    href={linkFor(entry)}
                    aria-current={entry === page ? "page" : undefined}
                    className={`rounded-md px-3 py-1.5 text-[13px] font-semibold ${
                      entry === page
                        ? "bg-accent text-accent-contrast"
                        : "text-text-muted hover:text-text"
                    }`}
                  >
                    {entry}
                  </Link>
                ),
              )}
              {page < pageCount ? (
                <Link
                  href={linkFor(page + 1)}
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

function Tag({ label, className }: { label: string; className: string }) {
  return (
    <span className={`inline-flex rounded-md px-2 py-[3px] text-[10px] font-semibold leading-4 ${className}`}>
      {label}
    </span>
  );
}
