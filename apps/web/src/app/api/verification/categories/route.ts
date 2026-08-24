import { NextResponse } from "next/server";
import { listVerificationCategories } from "@/server/verification-categories";

// The public category list — what the apply form's dropdown and any
// badge-explainer UI read. Only active categories currently accepting
// applications; the full list (including closed/inactive) is
// staff-only (/api/admin/verification/categories).
export async function GET() {
  const categories = await listVerificationCategories({ openForApplicationsOnly: true });
  return NextResponse.json({
    categories: categories.map((category) => ({
      slug: category.slug,
      name: category.name,
      publicLabel: category.publicLabel,
      meaning: category.meaning,
      criteria: category.criteria,
    })),
  });
}
