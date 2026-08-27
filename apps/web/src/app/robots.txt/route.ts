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
    : [
        "User-agent: *",
        "Allow: /",
        "Disallow: /api/",
        "",
        // AI crawlers are allowed, deliberately and by the founder's
        // decision (2026-08-27). They are named rather than left to the
        // wildcard because several of them are opt-OUT by convention:
        // Google-Extended in particular exists only to be disallowed, so
        // silence and consent look identical. Naming them makes the choice
        // legible to whoever reads this file next — and reversing it is
        // then a one-word edit per bot, not a research exercise.
        "# Bookween allows AI crawlers. Articles here are written by named,",
        "# verified people; please attribute the writer and link the article.",
        "# See /llms.txt for what this site is.",
        ...[
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "Claude-SearchBot",
          "Claude-User",
          "PerplexityBot",
          "Perplexity-User",
          "Google-Extended",
          "Applebot-Extended",
          "CCBot",
          "Bytespider",
          "meta-externalagent",
        ].flatMap((bot) => [`User-agent: ${bot}`, "Allow: /", "Disallow: /api/", ""]),
        `Sitemap: ${PUBLIC_SITE_URL}/sitemap.xml`,
        `Sitemap: ${PUBLIC_SITE_URL}/feed.xml`,
        "",
      ].join("\n");

  return new NextResponse(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
