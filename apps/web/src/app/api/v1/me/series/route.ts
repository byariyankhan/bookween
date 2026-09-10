import { NextResponse } from "next/server";
import { getSeriesLibraryForUser } from "@/server/series";
import { RATE_LIMITS } from "@/server/rate-limit";
import { requireWriterSession } from "@/server/writer-gate";

// The writer's own series shelf — what /series renders.
//
// Writer-gated through the one shared gate, which re-reads the verification
// fresh per request: /series is a Write surface, and a reader reaching it on
// the site is sent to the verification application rather than shown a page
// that can only ever be empty for them. The app's menu hides the row for a
// reader; this refuses it anyway, because a hidden control is not a check.
//
// Distinct from the summaries on a public profile: this one carries the
// description and every series including the private ones, and its count
// includes drafts — it is the writer's own shelf rather than what a visitor
// may see.
export async function GET(request: Request) {
  const gate = await requireWriterSession(
    request,
    RATE_LIMITS.browse,
    "Only verified writers have series.",
  );
  if (!gate.ok) return gate.response;

  const series = await getSeriesLibraryForUser(gate.session.user.id);
  return NextResponse.json({
    series: series.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      articleCount: item.articleCount,
      visibility: item.visibility,
      updatedAt: item.updatedAt.toISOString(),
    })),
  });
}
