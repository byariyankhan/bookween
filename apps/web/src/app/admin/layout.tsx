import type { Metadata } from "next";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { requireAdminPage } from "@/server/admin-auth";

export const dynamic = "force-dynamic";

// Segment-wide noindex: every /admin page inherits this, so a new admin
// screen can't be forgotten (proxy.ts additionally stamps X-Robots-Tag on
// every /admin response, and the dashboard host's robots.txt disallows all
// crawling — three independent layers, same rule as the auth gating).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// Shared chrome for every /admin route: the persistent left rail from the
// dashboard design, plus the scrolling main canvas beside it.
//
// Deliberately NOT a gate — /admin/login renders through this same layout,
// and every admin page and API route already checks the session itself (plus
// proxy.ts). No session simply means no chrome, so the login screen stays a
// bare centred card.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdminPage();

  if (!session.ok) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen bg-canvas text-text">
      <AdminSidebar email={session.email} />
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
