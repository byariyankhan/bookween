import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Android App Links verification (Digital Asset Links).
 *
 * Android fetches this over HTTPS, with no redirect, and only then will it open
 * bookween.com links directly in the app instead of the browser. Getting it
 * wrong is silent: the link simply keeps opening Chrome.
 *
 * A route handler rather than a file in public/ for two reasons. The house
 * pattern for served files is already route handlers (robots.txt, llms.txt,
 * feed.xml, sitemap.xml), and — the reason that actually matters — every one of
 * those refuses the dashboard host in its own body. proxy.ts's matcher now
 * excludes /.well-known, so the redirect that used to keep stray paths off
 * dashboard.bookween.com no longer covers this one, and the handler has to pay
 * that back itself. Without it, the app's package name and signing fingerprints
 * would be published on the admin host.
 *
 * NEVER a file in public/ as well: Next answers a path that exists in both with
 * a 500 ("A conflicting public file and page file was found"), and in a
 * production build the behaviour is not the loud one.
 */
export function GET(request: Request) {
  const host = (request.headers.get("host") ?? "").split(":")[0];
  if (host.startsWith("dashboard.")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const packageName = process.env.ANDROID_PACKAGE_NAME;
  // Comma-separated, because a release build and an upload key are two
  // different certificates and Play App Signing means the store's is a third.
  const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  // Nothing is invented here. Until the app is signed there is no real package
  // name and no real fingerprint, and a file containing a plausible-looking
  // fake would verify nothing while looking configured. 404 says the true
  // thing: this site has not claimed an app yet.
  if (!packageName || fingerprints.length === 0) {
    return new NextResponse("Not found", { status: 404 });
  }

  return NextResponse.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ],
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
