import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { OverviewStatCard } from "@/components/admin/overview-stat-card";
import { RecentUsersTable } from "@/components/admin/recent-users-table";
import { FileTextIcon, ShieldCheckIcon, UsersIcon } from "@/components/ui/icons";
import { requireAdminPage } from "@/server/admin-auth";
import { getAdminOverview } from "@/server/admin-overview";

export const metadata: Metadata = { title: "Dashboard Overview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// The dashboard landing screen (Figma 386:6 "01 — Overview"). Layer two of
// the three-layer admin gate — proxy.ts checks first, every /api/admin route
// checks independently, and none of them trusts that another already ran.
export default async function AdminOverviewPage() {
  const session = await requireAdminPage();
  if (!session.ok) notFound();

  const overview = await getAdminOverview();

  return (
    <>
      <AdminPageHeader title="Dashboard Overview" />
      <div className="flex flex-col gap-[18px] px-8 py-5">
        <div className="flex flex-col gap-4 md:flex-row">
          <OverviewStatCard
            label="Total Users"
            value={overview.totalUsers}
            icon={<UsersIcon className="size-[18px]" />}
          />
          <OverviewStatCard
            label="Active Authors"
            value={overview.activeAuthors}
            icon={<ShieldCheckIcon className="size-[18px]" />}
          />
          <OverviewStatCard
            label="Articles Published"
            value={overview.publishedArticles}
            icon={<FileTextIcon className="size-[18px]" />}
          />
        </div>

        {/* The frame's Subscription/Membership analytics cards are gone on
            the founder's order — no billing exists, and even a clearly
            labelled not-live placeholder wasn't wanted. When subscriptions
            launch they come back with real numbers. */}
        <RecentUsersTable users={overview.recentUsers} />
      </div>
    </>
  );
}
