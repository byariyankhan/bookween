import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { TaxonomyManager } from "@/components/admin/taxonomy-manager";
import { requireAdminPage } from "@/server/admin-auth";
import { getTaxonomyForAdmin } from "@/server/taxonomy";

export const metadata: Metadata = { title: "Categories", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// The article-content taxonomy manager (founder's ask): the 14+ primary
// categories and their topic tags, DB-backed since 0055 — add, rename,
// re-parent, hide, delete, all live. Distinct from Verification
// Categories, which is the writer-verification system; this screen is
// what the EDITOR's category picker, the topic tags, and reader interests
// run on. Usage counts are real published-post counts so a delete is an
// informed decision.
export default async function AdminCategoriesPage() {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const { categories, topics } = await getTaxonomyForAdmin();

  return (
    <>
      <AdminPageHeader title="Categories" />
      <div className="flex flex-col gap-6 p-8">
        <TaxonomyManager categories={categories} topics={topics} />
        <p className="text-xs leading-4 text-text-muted">
          Changes apply immediately platform-wide — the article editor&apos;s pickers, reader
          interests, and publish validation all read these rows live. Deleting or hiding never
          touches already-published articles: they keep their slug as history, and their cards keep
          showing a readable name.
        </p>
      </div>
    </>
  );
}
