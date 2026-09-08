# Deep links

How a bookween.com link opens in the app instead of the browser, and what has
to be true on the server for that to work at all.

Both platforms verify the same way: they fetch one file from the site over
HTTPS, with no redirect, and only then will they hand links to the app. Every
failure mode is silent — the link simply keeps opening the browser — so the
things that break this are worth writing down.

Implemented and served. `apps/web/scripts/verify-deep-links.mjs` checks every
claim below against a running server.

---

## The two files

| Platform | Path | Handler |
| --- | --- | --- |
| Android App Links | `/.well-known/assetlinks.json` | `apps/web/src/app/.well-known/assetlinks.json/route.ts` |
| iOS Universal Links | `/.well-known/apple-app-site-association` | `apps/web/src/app/.well-known/apple-app-site-association/route.ts` |

Route handlers, not files in `public/`. Three reasons, in order of how badly
each one bites:

1. **The dashboard host.** `proxy.ts` 307-redirects every non-`/admin` path on
   `dashboard.bookween.com`. Excluding `.well-known` from its matcher — which
   the verification fetch requires, since a redirect fails it — removes that
   protection for this path family, so each handler refuses the dashboard host
   itself. `robots.txt`, `sitemap.xml`, `llms.txt` and `feed.xml` already do
   exactly this, for exactly this reason. Without it, the app's package name
   and signing fingerprints would be published on the admin host.
2. **The AASA file has no extension.** Next's static handler types a `public/`
   file by mime lookup on its path, and an extensionless path falls through to
   `application/octet-stream`. A handler sets `Content-Type` itself and cannot
   drift.
3. It is the house pattern for served files already.

**Never add a `public/.well-known/` copy as well.** Next answers a path that
exists in both with `500 A conflicting public file and page file was found`,
and that error is behind an `opts.dev` guard — so development is the loud case
and production is not.

## The matcher exclusion

`apps/web/src/proxy.ts`:

```
|\\.well-known(?:/|$)
```

`(?:` and not `(`. Next rejects a matcher containing a capturing group with
`Capturing groups are not allowed`, and a rejected config means the middleware
does not run **at all** — every gate in it silently stops applying. That fails
open, which is the worst possible way for this to be wrong, and only starting
the server catches it.

`(?:/|$)` rather than `/` so that bare `/.well-known` is excluded too.

## Nothing is invented

Both handlers `404` until configured, and configuration comes from
`infra/docker-compose.yml`:

| Variable | Meaning |
| --- | --- |
| `ANDROID_PACKAGE_NAME` | e.g. `com.bookween.app` |
| `ANDROID_SHA256_FINGERPRINTS` | comma-separated; a release key, an upload key and Play App Signing's own are three different certificates and all have to verify |
| `IOS_APP_ID` | `<10-char team id>.<bundle id>` |

None of these is a secret — `assetlinks.json` publishes the package name and
the fingerprints to the whole internet, which is the entire point of the file.
They are environment values because they are not known until the app is signed.

A file containing a plausible-looking fake fingerprint would verify nothing
while looking configured, so an unset variable produces a `404` instead: the
true statement is "this site has not claimed an app yet".

## What the iOS file claims

`components` lists every path a reader can be sent a link to — `/article/*`,
`/p/*`, `/id/*`, `/category/*`, `/topic/*`, `/series/*`, `/memberships/*` — and
nothing else. `/api` is machinery and `/admin` does not exist on this host.

## Certificates

`/.well-known/acme-challenge/*` now `404`s instead of `307`ing on the dashboard
host. Neither answer serves a token, so this changes nothing for renewal:
bookween.com's certificate is issued through certbot's nginx plugin, not
webroot. If renewal is ever moved to webroot, it needs an nginx
`location ^~ /.well-known/acme-challenge/` block in the shared server block —
serving it from Next was never the mechanism.
