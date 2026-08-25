import { requireAdminPage } from "@/server/admin-auth";
import { AdminLogoutButton } from "@/components/admin/admin-logout-button";

export const dynamic = "force-dynamic";

// Shared chrome for every /admin page: a slim bar showing who's signed in
// to the dashboard, with a real logout. Deliberately NOT a gate — the login
// page lives under this layout too, and every admin page/API already gates
// itself independently (plus proxy.ts). No session → no bar, nothing else.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdminPage();

  return (
    <div className="min-h-screen bg-canvas">
      {session.ok && (
        <div className="flex items-center justify-between border-b border-border bg-surface px-6 py-2.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">
            Bookween Dashboard
          </span>
          <div className="flex items-center gap-4">
            <span className="text-xs text-text-muted">{session.email}</span>
            <AdminLogoutButton />
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
