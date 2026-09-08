import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Apple Universal Links (the AASA file). Phase 4, served from Phase 1.
 *
 * It exists this early for one reason: the path has no file extension, so a
 * copy in public/ would be served as application/octet-stream by Next's static
 * handler (mime lookup falls through to the default type). A route handler sets
 * the content type itself and cannot drift.
 *
 * Same dashboard-host refusal as assetlinks.json, and the same rule about
 * inventing nothing: without a real team id and bundle id there is no file to
 * serve, so this 404s until IOS_APP_ID is set.
 */
export function GET(request: Request) {
  const host = (request.headers.get("host") ?? "").split(":")[0];
  if (host.startsWith("dashboard.")) {
    return new NextResponse("Not found", { status: 404 });
  }

  // "<10-character team id>.<bundle id>", e.g. ABCDE12345.com.bookween.app
  const appId = process.env.IOS_APP_ID;
  if (!appId) {
    return new NextResponse("Not found", { status: 404 });
  }

  return NextResponse.json(
    {
      applinks: {
        details: [
          {
            appIDs: [appId],
            // Everything a reader can be sent a link to, and nothing else:
            // /api is machinery and /admin does not exist on this host.
            components: [
              { "/": "/article/*" },
              { "/": "/p/*" },
              { "/": "/id/*" },
              { "/": "/category/*" },
              { "/": "/topic/*" },
              { "/": "/series/*" },
              { "/": "/memberships/*" },
            ],
          },
        ],
      },
    },
    {
      headers: {
        // Apple's CDN fetches this, and an extensionless path has no mime type
        // to look up — so the header is the only thing that says what it is.
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}
