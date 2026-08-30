import { NextResponse } from "next/server";
import { policyRoutes } from "@/components/legal/policy-content";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import {
  profileEntries,
  publishedArticleEntries,
  seriesEntries,
  taxonomyEntries,
  type SitemapEntry,
} from "@/server/sitemap";

export const dynamic = "force-dynamic";

// A route handler rather than the app/sitemap.ts convention, for the same
// reason robots.txt is one: that convention cannot see the request Host, and
// the dashboard host must not publish a sitemap at all. proxy.ts's matcher
// already excludes /sitemap.xml, so this serves with nothing in the way.

const STATIC_PATHS = [
  "/",
  "/about",
  "/help",
  ...Object.values(policyRoutes),
];

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function urlElement({ path, lastModified }: SitemapEntry): string {
  const loc = `<loc>${escapeXml(`${PUBLIC_SITE_URL}${path}`)}</loc>`;
  // lastmod is omitted rather than invented when there is no real timestamp
  // to report — a made-up date is worse than none.
  const lastmod = lastModified ? `<lastmod>${lastModified.toISOString()}</lastmod>` : "";
  return `<url>${loc}${lastmod}</url>`;
}

export async function GET(request: Request) {
  const host = (request.headers.get("host") ?? "").split(":")[0];
  if (host.startsWith("dashboard.")) {
    // The dashboard is an internal tool; its robots.txt already disallows
    // everything, and it has no public content to offer a crawler.
    return new NextResponse("Not found", { status: 404 });
  }

  const [articles, profiles, series, taxonomy] = await Promise.all([
    publishedArticleEntries(),
    profileEntries(),
    seriesEntries(),
    taxonomyEntries(),
  ]);

  const entries: SitemapEntry[] = [
    ...STATIC_PATHS.map((path) => ({ path, lastModified: null })),
    ...articles,
    ...taxonomy,
    ...profiles,
    ...series,
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries
    .map(urlElement)
    .join("\n")}\n</urlset>\n`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      // Content changes whenever anyone publishes; an hour is short enough
      // to stay fresh and long enough that a crawler cannot make this query
      // run on every request.
      "Cache-Control": "public, max-age=3600",
    },
  });
}
