import { NextResponse } from "next/server";
import { getActiveTaxonomy } from "@/server/taxonomy";

// The live content taxonomy (active categories + topics) for client-side
// pickers — the editor's category/topic fields, the onboarding and
// settings interests pickers. Public on purpose: every value here is
// visible on the public site anyway (category names on cards, topic
// pickers in the editor), same stance as /api/verification/categories.
export async function GET() {
  return NextResponse.json(await getActiveTaxonomy());
}
