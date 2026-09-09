import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import {
  getCategoryPage,
  getPublishedPostsForTopic,
  getPublishedPostsInCategory,
  getTopicPage,
  parseHubPage,
} from "@/server/taxonomy-pages";

// A category or topic hub, as data.
//
// `/category/[slug]` and `/topic/[slug]` are server components that call
// getCategoryPage and getPublishedPostsInCategory directly, so a hub has never
// been fetchable — the Android app could list the taxonomy from
// /api/taxonomy and then had nowhere to go. This is the same two functions
// behind a route, so the app and the site cannot show different articles for
// the same category.
//
// One route for both kinds rather than two: they differ in which server
// function is called and in nothing else a client can see, and two routes
// would be two places to forget the rate limit.
//
// The session is optional on purpose. A hub is public — a guest browsing
// categories is the common case — and reading it signed in changes nothing
// about what comes back; it only makes the rate limit count per reader instead
// of per IP.
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/taxonomy/[kind]/[slug]">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session?.user.id);
  if (limited) return limited;

  const { kind, slug } = await params;
  if (kind !== "category" && kind !== "topic") {
    return NextResponse.json(
      { error: "Unknown taxonomy kind.", code: "TAXONOMY_KIND_UNKNOWN" },
      { status: 404 },
    );
  }

  const page = parseHubPage(new URL(request.url).searchParams.get("page") ?? undefined);

  if (kind === "category") {
    const category = await getCategoryPage(slug);
    if (!category) {
      return NextResponse.json(
        { error: "Category not found.", code: "TAXONOMY_NOT_FOUND" },
        { status: 404 },
      );
    }
    const hub = await getPublishedPostsInCategory(slug, page);
    return NextResponse.json({
      kind,
      slug: category.slug,
      label: category.label,
      // The topics inside this category, so an app can offer the same
      // narrowing the web page does without a second request.
      topics: category.topics,
      ...hub,
    });
  }

  const topic = await getTopicPage(slug);
  if (!topic) {
    return NextResponse.json(
      { error: "Topic not found.", code: "TAXONOMY_NOT_FOUND" },
      { status: 404 },
    );
  }
  const hub = await getPublishedPostsForTopic(slug, page);
  return NextResponse.json({
    kind,
    slug: topic.slug,
    label: topic.label,
    // Where this topic sits, so a reader can go up a level.
    parentSlug: topic.primarySlug,
    parentLabel: topic.primaryLabel,
    ...hub,
  });
}
