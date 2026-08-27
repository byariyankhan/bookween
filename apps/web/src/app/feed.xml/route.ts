import { NextResponse } from "next/server";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { languageTagFor } from "@/lib/languages";
import { recentPublishedArticles } from "@/server/feed";

export const dynamic = "force-dynamic";

// An RSS 2.0 feed of the newest articles.
//
// Two audiences. Readers and aggregators, obviously — but also Google, which
// accepts an RSS or Atom feed as a sitemap in Search Console and refetches
// it far more eagerly than a full sitemap, precisely because a feed only
// ever claims to hold what is new. It is the closest thing to "tell Google
// now" that Google actually supports.
//
// Host-aware for the same reason sitemap.xml and robots.txt are: the
// dashboard host publishes nothing.

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export async function GET(request: Request) {
  const host = (request.headers.get("host") ?? "").split(":")[0];
  if (host.startsWith("dashboard.")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const articles = await recentPublishedArticles();
  const newest = articles[0]?.publishedAt ?? null;

  const items = articles
    .map((article) => {
      const url = `${PUBLIC_SITE_URL}/article/${encodeURIComponent(article.slug)}`;
      const parts = [
        `<title>${escapeXml(article.title)}</title>`,
        `<link>${escapeXml(url)}</link>`,
        // Permanent identity for the item, independent of the URL.
        `<guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `<pubDate>${article.publishedAt.toUTCString()}</pubDate>`,
      ];
      // Omitted rather than invented when the article has no excerpt yet.
      if (article.excerpt) parts.push(`<description>${escapeXml(article.excerpt)}</description>`);
      if (article.authorName) parts.push(`<author>${escapeXml(article.authorName)}</author>`);
      // Per item, because the feed is genuinely mixed. RSS 2.0 only has a
      // channel-level <language>, which is why there is none below: claiming
      // the whole feed is English would be false the moment a Bengali
      // article appears, and it already would be.
      const tag = languageTagFor(article.language);
      if (tag) parts.push(`<dc:language>${escapeXml(tag)}</dc:language>`);
      return `<item>${parts.join("")}</item>`;
    })
    .join("");

  const body =
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">` +
    `<channel>` +
    `<title>Bookween</title>` +
    `<link>${escapeXml(PUBLIC_SITE_URL)}</link>` +
    `<description>New writing on Bookween.</description>` +
    `<atom:link href="${escapeXml(`${PUBLIC_SITE_URL}/feed.xml`)}" rel="self" type="application/rss+xml"/>` +
    (newest ? `<lastBuildDate>${newest.toUTCString()}</lastBuildDate>` : "") +
    items +
    `</channel></rss>`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=600",
    },
  });
}
