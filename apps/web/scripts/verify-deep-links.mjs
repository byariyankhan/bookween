// Will a bookween.com link open in the app?
//
// Android and Apple each fetch one file over HTTPS, refuse a redirect, and say
// nothing when it goes wrong — the link just keeps opening the browser. That
// silence is why this is a script and not a reading of the code.
//
// It runs against a dev server and needs no database.
//
//   cd apps/web
//   pnpm exec next dev --webpack -p 3112 &
//   node scripts/verify-deep-links.mjs
//
// The configured half needs the values set on the server it is pointed at:
//   ANDROID_PACKAGE_NAME=com.bookween.app \
//   ANDROID_SHA256_FINGERPRINTS="AA:BB:...,11:22:..." \
//   IOS_APP_ID=ABCDE12345.com.bookween.app \
//   pnpm exec next dev --webpack -p 3112
// With them unset the script checks the unconfigured half instead and says so.

import { request as httpRequest } from "node:http";

const BASE = process.env.DEEP_LINK_BASE ?? "http://127.0.0.1:3112";
const ANDROID = "/.well-known/assetlinks.json";
const APPLE = "/.well-known/apple-app-site-association";
const DASHBOARD = "dashboard.bookween.com";

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  — " + detail : ""}`);
  if (!ok) failures += 1;
};
// node:http rather than fetch, for one reason: `Host` is a forbidden header
// name in fetch, so `headers: { Host: "dashboard.bookween.com" }` is silently
// DROPPED and every dashboard-host check quietly tests the normal host instead.
// The first version of this file did that and reported the wrong answer twice.
//
// Redirects are never followed here either — a 307 that a client follows looks
// like a pass, and a redirect is precisely what fails verification.
function get(path, host) {
  const url = new URL(`${BASE}${path}`);
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method: "GET",
        headers: host ? { Host: host } : {},
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            ok: res.statusCode >= 200 && res.statusCode < 300,
            headers: { get: (name) => res.headers[name.toLowerCase()] ?? null },
            json: async () => JSON.parse(Buffer.concat(chunks).toString("utf8")),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}

async function main() {
  console.log("\n1. the proxy is out of the way\n");
  // The middleware 307s every non-/admin path on the dashboard host. If it
  // still saw .well-known, verification would fail there — and, worse, a
  // capturing group in the matcher makes Next reject the whole config, which
  // stops EVERY gate in proxy.ts from running. This check is the tripwire for
  // that, so it deliberately asserts a control as well.
  const control = await get("/about", DASHBOARD);
  check("a normal path on the dashboard host still redirects — the proxy is running",
    control.status === 307, `HTTP ${control.status}`);
  for (const path of [ANDROID, APPLE, "/.well-known/acme-challenge/token", "/.well-known"]) {
    const res = await get(path, DASHBOARD);
    check(`${path} is not redirected`, res.status !== 307 && res.status !== 308, `HTTP ${res.status}`);
  }

  console.log("\n2. the dashboard host is refused by the handlers themselves\n");
  for (const path of [ANDROID, APPLE]) {
    const res = await get(path, DASHBOARD);
    check(`${path} 404s on the dashboard host`, res.status === 404, `HTTP ${res.status}`);
  }

  const androidRes = await get(ANDROID);
  const appleRes = await get(APPLE);
  const configured = androidRes.status === 200;

  if (!configured) {
    console.log("\n3. unconfigured, which is a state with an answer of its own\n");
    check("assetlinks.json 404s rather than serving an invented fingerprint",
      androidRes.status === 404, `HTTP ${androidRes.status}`);
    check("the AASA file does the same", appleRes.status === 404, `HTTP ${appleRes.status}`);
    console.log("\n  (set ANDROID_PACKAGE_NAME, ANDROID_SHA256_FINGERPRINTS and IOS_APP_ID");
    console.log("   on the server to check the configured half too)\n");
  } else {
    console.log("\n3. configured\n");
    check("assetlinks.json is served", androidRes.ok, `HTTP ${androidRes.status}`);
    check("as application/json — Android will not accept it otherwise",
      (androidRes.headers.get("content-type") ?? "").includes("application/json"),
      String(androidRes.headers.get("content-type")));
    const links = await androidRes.json();
    check("it is a LIST of statements, which is the shape Android expects", Array.isArray(links));
    const target = links?.[0]?.target;
    check("the statement delegates all URLs to an android_app",
      links?.[0]?.relation?.includes("delegate_permission/common.handle_all_urls") &&
        target?.namespace === "android_app");
    check("the package name is there", typeof target?.package_name === "string" && target.package_name.length > 0,
      String(target?.package_name));
    check("every fingerprint is trimmed — a comma-separated list must not keep its spaces",
      Array.isArray(target?.sha256_cert_fingerprints) &&
        target.sha256_cert_fingerprints.length > 0 &&
        target.sha256_cert_fingerprints.every((f) => f === f.trim() && f.length > 0),
      JSON.stringify(target?.sha256_cert_fingerprints?.map((f) => f.slice(0, 8) + "…")));

    check("the AASA file is served", appleRes.ok, `HTTP ${appleRes.status}`);
    // The reason this file is a handler at all: it has no extension, so a copy
    // in public/ would be typed application/octet-stream.
    check("as application/json, despite having no file extension",
      (appleRes.headers.get("content-type") ?? "").includes("application/json"),
      String(appleRes.headers.get("content-type")));
    const aasa = await appleRes.json();
    const detail = aasa?.applinks?.details?.[0];
    check("it claims an app id", typeof detail?.appIDs?.[0] === "string", String(detail?.appIDs?.[0]));
    check("and claims reader paths only — never /api or /admin",
      Array.isArray(detail?.components) &&
        detail.components.length > 0 &&
        detail.components.every((c) => !c["/"].startsWith("/api") && !c["/"].startsWith("/admin")),
      JSON.stringify(detail?.components?.map((c) => c["/"])));
  }

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}\n`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((error) => { console.error("harness error:", error.message); process.exit(2); });
