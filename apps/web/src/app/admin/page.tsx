import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { MembershipOverviewCard } from "@/components/admin/membership-overview-card";
import { OverviewStatCard } from "@/components/admin/overview-stat-card";
import { RecentUsersTable } from "@/components/admin/recent-users-table";
import { SubscriptionOverviewCard } from "@/components/admin/subscription-overview-card";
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

        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
          <SubscriptionOverviewCard />
          <MembershipOverviewCard
            launched={overview.memberships.launched}
            segments={[
              { label: "Active", value: 0, color: "var(--color-accent)" },
              { label: "Expired", value: 0, color: "var(--color-text-muted)" },
              { label: "Trial", value: 0, color: "var(--color-admin-warning)" },
            ]}
          />
        </div>

        <RecentUsersTable users={overview.recentUsers} />
      </div>
    </>
  );
}
