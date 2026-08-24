import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryEditor } from "@/components/admin/category-editor";
import { CategoryBadgeIcon } from "@/components/verification/verification-badges";
import { requireStaffPage } from "@/server/admin-auth";
import { listVerificationCategoriesForAdmin } from "@/server/verification-categories";

export const metadata: Metadata = {
  title: "Verification categories",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// The "Verification Categories" half of the admin model — managing the
// verification SYSTEM (names, labels, meaning, criteria, open/closed),
// distinct from reviewing individual Requests. Categories live in the DB
// (0042); the one code-side piece is each category's badge icon
// (verification-badges.tsx), which is why there's no create-category UI
// here yet — a new category without an icon would ship a generic seal.
// Same three-layer staff gating as every admin surface.
export default async function AdminVerificationCategoriesPage() {
  const staff = await requireStaffPage("/admin/verification/categories");
  if (!staff.ok) notFound();

  const categories = await listVerificationCategoriesForAdmin();

  return (
    <main className="mx-auto min-h-screen max-w-[820px] bg-canvas px-6 py-10 text-text">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-2xl font-bold">Verification categories</h1>
        <Link href="/admin/verification" className="text-sm font-medium text-accent hover:text-accent-hover">
          Verification queue →
        </Link>
      </div>
      <p className="mt-1 text-sm text-text-muted">
        The verification system itself — edits apply immediately (the apply form and application
        validation read these rows live). Turning a category off never touches already-verified
        writers; it only stops new applications.
      </p>

      <div className="mt-6 space-y-4">
        {categories.map((category) => (
          <section key={category.slug} className="rounded-card border border-border bg-surface p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                  <CategoryBadgeIcon slug={category.slug} className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-base font-semibold">{category.name}</p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    {category.publicLabel} · slug <code>{category.slug}</code>
                  </p>
                </div>
              </div>
              <dl className="flex gap-5 text-sm">
                <div className="text-right">
                  <dt className="text-xs text-text-muted">Verified</dt>
                  <dd className="font-semibold">{category.verifiedCount.toLocaleString("en-US")}</dd>
                </div>
                <div className="text-right">
                  <dt className="text-xs text-text-muted">Pending</dt>
                  <dd className="font-semibold">
                    {category.pendingApplications.toLocaleString("en-US")}
                  </dd>
                </div>
              </dl>
            </div>

            <CategoryEditor
              slug={category.slug}
              initial={{
                name: category.name,
                publicLabel: category.publicLabel,
                meaning: category.meaning,
                criteria: category.criteria,
                isActive: category.isActive,
                applicationsOpen: category.applicationsOpen,
              }}
            />
          </section>
        ))}
      </div>

      <p className="mt-6 text-xs text-text-muted">
        Adding a brand-new category needs its badge icon in the code icon family first
        (verification-badges.tsx) — ask for it as a change, so a category never launches with a
        generic seal.
      </p>
    </main>
  );
}
