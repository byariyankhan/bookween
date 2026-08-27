import { NextResponse } from "next/server";
import { PUBLIC_SITE_URL } from "@/lib/public-site";

export const dynamic = "force-dynamic";

// Host-aware robots.txt — the one file, two answers:
// - dashboard.bookween.com: refuse ALL crawling. The dashboard is an internal
//   tool; no bot has any business fetching it. (Belt and braces with the
//   X-Robots-Tag noindex header proxy.ts puts on every /admin response — a
//   crawler that ignores robots.txt still gets told not to index.)
// - bookween.com: everything public is crawlable; /api/ is machinery, not
//   content. /admin isn't listed here on purpose — it 404s on this host
//   anyway (ADMIN_HOST_ONLY), and naming it would only advertise the path.
//
// A route handler rather than the app/robots.ts metadata convention because
// that convention can't see the request Host, and the two hosts need
// opposite answers. proxy.ts's matcher already excludes /robots.txt, so this
// serves directly with no middleware in the way.
export function GET(request: Request) {
  const host = (request.headers.get("host") ?? "").split(":")[0];
  const isDashboardHost = host.startsWith("dashboard.");

  const body = isDashboardHost
    ? "User-agent: *\nDisallow: /\n"
    : `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${PUBLIC_SITE_URL}/sitemap.xml\nSitemap: ${PUBLIC_SITE_URL}/feed.xml\n`;

  return new NextResponse(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
