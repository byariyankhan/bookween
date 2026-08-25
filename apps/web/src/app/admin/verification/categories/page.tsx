import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { CategoriesManager } from "@/components/admin/categories-manager";
import { requireAdminPage } from "@/server/admin-auth";
import { listVerificationCategoriesForAdmin } from "@/server/verification-categories";

export const metadata: Metadata = {
  title: "Verification categories",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// The "Verification Categories" half of the admin model, redesigned to
// Figma 494:4 "02c": four stat cards over the categories table, with a
// right-hand detail drawer per category (Manage). Every number is real —
// counts come from the same per-category subqueries the old page used.
// Editing still goes through PATCH /api/admin/verification/categories/[slug]
// (staff + validation server-side); there's still no create-category UI on
// purpose — a new category needs its badge icon in code first.
export default async function AdminVerificationCategoriesPage() {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const categories = await listVerificationCategoriesForAdmin();

  const activeCount = categories.filter((category) => category.isActive).length;
  const inactiveCount = categories.length - activeCount;
  const totalVerified = categories.reduce((sum, category) => sum + category.verifiedCount, 0);
  const mostUsed = categories.reduce(
    (best, category) => (category.verifiedCount > (best?.verifiedCount ?? 0) ? category : best),
    null as (typeof categories)[number] | null,
  );

  return (
    <>
      <AdminPageHeader title="Verification Categories" />
      <div className="flex flex-col gap-6 px-8 pb-8 pt-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Verification Categories"
            value={String(categories.length)}
            note={`${activeCount} active`}
            noteClass="text-accent"
          />
          <StatCard
            label="Verified Publishers"
            value={totalVerified.toLocaleString("en-US")}
            note="Across all categories"
            noteClass="text-text-muted"
          />
          <StatCard
            label="Most Used Category"
            value={mostUsed && mostUsed.verifiedCount > 0 ? mostUsed.name : "—"}
            note={
              mostUsed && mostUsed.verifiedCount > 0
                ? `${mostUsed.verifiedCount.toLocaleString("en-US")} verified`
                : "No verified writers yet"
            }
            noteClass={mostUsed && mostUsed.verifiedCount > 0 ? "text-admin-warning" : "text-text-muted"}
          />
          <StatCard
            label="Inactive Categories"
            value={String(inactiveCount)}
            note={inactiveCount === 0 ? "All categories available" : "Hidden from applicants"}
            noteClass={inactiveCount === 0 ? "text-admin-positive" : "text-admin-warning"}
          />
        </div>

        <CategoriesManager categories={categories} />
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  note,
  noteClass,
}: {
  label: string;
  value: string;
  note: string;
  noteClass: string;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-admin-border bg-admin-sidebar p-5">
      <p className="text-[13px] leading-[18px] text-text-muted">{label}</p>
      <div>
        <p className="truncate text-[28px] font-bold leading-9 text-text">{value}</p>
        <p className={`mt-1 text-[11px] font-medium leading-4 ${noteClass}`}>{note}</p>
      </div>
    </div>
  );
}
