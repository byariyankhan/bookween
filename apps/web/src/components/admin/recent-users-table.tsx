import Link from "next/link";
import { formatShortDate } from "@/lib/feed-format";
import { publicProfileUrl } from "@/lib/public-site";
import type { RecentUser } from "@/server/admin-overview";

// Figma 386:173. Real accounts, newest first. "Type" is the platform's actual
// role rule — a profile only becomes a Writer when a staff decision sets
// verifiedCategory — so the badge is derived, never stored twice.
export function RecentUsersTable({ users }: { users: RecentUser[] }) {
  return (
    <section className="flex min-w-0 flex-1 flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[18px] font-semibold leading-6 text-text">Recent Registered Users</h2>
        <Link href="/admin/users" className="text-[13px] font-semibold leading-[18px] text-accent hover:text-accent-hover">
          View All
        </Link>
      </div>

      {users.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-text-muted">No accounts yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-admin-border text-[13px] font-semibold leading-[18px] text-text-muted">
                <th scope="col" className="pb-3 font-semibold">Name</th>
                <th scope="col" className="pb-3 font-semibold">Email</th>
                <th scope="col" className="w-[100px] pb-3 font-semibold">Type</th>
                <th scope="col" className="w-[100px] pb-3 font-semibold">Joined</th>
                <th scope="col" className="w-[90px] pb-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-admin-border last:border-0">
                  <td className="max-w-0 truncate py-3.5 pr-4 text-[13px] font-semibold leading-[18px] text-text">
                    {user.code ? (
                      <a href={publicProfileUrl(user.code)} target="_blank" rel="noreferrer" className="hover:text-accent">
                        {user.name}
                      </a>
                    ) : (
                      user.name
                    )}
                  </td>
                  <td className="max-w-0 truncate py-3.5 pr-4 text-[13px] leading-[18px] text-text-muted">
                    {user.email}
                  </td>
                  <td className="py-3.5 pr-4">
                    <span
                      className={`inline-flex rounded-md px-2 py-1 text-[12px] font-semibold leading-4 ${
                        user.type === "Writer" ? "bg-accent/12 text-accent" : "bg-[#3182ce]/15 text-[#5ea3e0]"
                      }`}
                    >
                      {user.type}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4 text-[13px] leading-[18px] text-text-muted">
                    {formatShortDate(user.joinedAt)}
                  </td>
                  <td className="py-3.5">
                    <span className="flex items-center gap-1.5 text-[13px] leading-[18px] text-text">
                      <span
                        aria-hidden
                        className={`size-1.5 shrink-0 rounded-full ${
                          user.status === "active" ? "bg-online" : "bg-admin-danger"
                        }`}
                      />
                      {user.status === "active" ? "Active" : "Suspended"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
