# Versioning, for an API that will outlive the app calling it

The web has no version problem. It ships new JavaScript on every load, so client
and server are always the same age.

An APK is not like that. Once it is on a phone it calls the endpoints it was
built against, and it keeps calling them until its owner chooses to update —
which some never will. On the audience Bookween is built for, a two-year-old
build on a phone that is out of storage is not an edge case.

Everything below follows from that one asymmetry.

---

## The decision

**`/api/v1/...` is served as an alias of the existing `/api/...` by a single
rewrite. The handlers are not copied, moved, renamed or re-exported. The version
number names the *contract*, not the client.**

    // next.config.ts — Phase 1, not Phase 0
    async rewrites() {
      return {
        beforeFiles: [],
        afterFiles: [{ source: "/api/:version(v[0-9]+)/:path*", destination: "/api/:path*" }],
        fallback: [],
      };
    }

So `/api/v1/bookmarks` and `/api/bookmarks` are the same file, the same session
check, the same rate-limit bucket. `/api/...` **is** v1 semantics, permanently,
because 128 web call sites already depend on it.

A second version is not another rewrite. It is a real directory —
`src/app/api/v2/<name>/route.ts` — added only for the handful of operations
whose shape actually changed. Everything unchanged keeps resolving through the
v1 alias to the one implementation.

### Why this rather than a duplicate namespace

The obvious alternative is a genuinely separate `/api/v1/**` tree so the two
promises live in different files. It is honest and it is expensive: 66 handlers
duplicated on day one, every one of them a place for the two copies to drift
while both look correct.

The alias buys the same guarantee for one line, on one condition: **an
unversioned change must be additive.** Adding a response key, an optional
request field, a new endpoint — fine. Removing a key, renaming one, narrowing a
type, changing a status code or a default — that is a v2 file, not an edit.

### The honest weakness

Nothing mechanical enforces that rule. A web-only change to a response shape
would flow straight through the alias to a shipped app, and the app would find
out from its users.

`contract/operations.json` is the mitigation and it is a partial one: it records
every response shape, and `--check` fails when an operation appears or
disappears — but it cannot tell that a field inside a shape changed meaning.
Until that gap is closed, the discipline is a review habit, and it should be
written on the pull-request template rather than trusted to memory.

That is the real cost of the alias, and it is stated here so the choice is made
with it rather than around it.

### One correction to the reasoning, from Next's own documentation

It is tempting to say the rewrite is safe because the filesystem is checked
first. That is only half true, and the half that is false is the half that
matters here.

`node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/rewrites.md`
gives the order: static files and **non-dynamic** pages are served at step 5,
`afterFiles` rewrites are tried at step 6, and **dynamic routes are matched at
step 7** — after the rewrites. Most of this API is dynamic
(`/api/articles/[id]/comments`), so "the file wins first" does not hold for it.

What actually makes the rewrite safe is its **source pattern**: it requires a
literal `v<digits>` segment immediately after `/api/`, and no route in this app
begins that way. No live web path can match it, whichever step it is tried at.

`afterFiles` is still the right bucket rather than `beforeFiles` — `beforeFiles`
runs ahead of the filesystem entirely, so a real `/api/v1/...` route added later
would be shadowed by the rewrite instead of serving itself. But the safety comes
from the pattern, not from the bucket.

### What was rejected

- **Header versioning** (`Accept-Version: 1`). It works and it is invisible: it
  does not appear in an nginx access log, so "which version is this reader's app
  calling" cannot be answered from the logs during an incident, and one call site
  that forgets the header silently gets the default. A version belongs in the
  request line.
- **No versioning, additive discipline only.** What the API does today, and fine
  while the only client redeploys itself. It fails the first time a field must
  change meaning rather than merely appear — and by then there is no way to add
  versioning to the builds already installed.
- **A `beforeFiles` rewrite.** See above: it is the one variant that can capture
  a live path if the source is ever loosened.

## Telling an old app to update — which must exist in the first release

This is the piece that cannot be added later. An app that does not already know
how to be told "you are too old" can never be told.

**Every request from a native client carries its identity:**

    X-Bookween-Client: android; v=1.4.0; build=140
    X-Bookween-Client: ios; v=1.4.0; build=140

The web sends nothing; an absent header means web.

**Every `/api/v1/*` response carries the floor and the nudge:**

    X-Bookween-Min-Client: 1.2.0      // below this, writes are refused
    X-Bookween-Latest-Client: 1.6.0   // the app may suggest an update, once

Carried on every response rather than fetched from an endpoint of their own:
no extra round trip, and no dedicated call a broken build might fail to make.

**Refusal:**

    426 Upgrade Required
    { "error": "This version of Bookween is no longer supported.",
      "code": "CLIENT_TOO_OLD",
      "minVersion": "1.2.0",
      "storeUrl": "https://..." }

426 is chosen because it appears nowhere in the current API's status surface, so
it can never be confused with an existing meaning.

**The hard floor applies to writes only** — POST, PUT, PATCH, DELETE. Reading
stays open to any version, forever. A reader on an old device that cannot update
must still be able to read Bookween; refusing them the whole product to force a
store visit is the wrong trade for a reading app.

> **This one is the founder's call, not an engineering constraint.** Everything
> else in this document follows from how shipped apps behave. This is a product
> judgement about what an un-updatable reader is still allowed to do, and it can
> go the other way without changing anything else here.

Enforcement belongs in `proxy.ts`, in the existing `/api/` branch — the same
argument that put the email-verification gate there: it is the one place a new
route cannot forget it.

## The error envelope, and the one thing it is missing

Every failure already returns `{ error: string }` — 344 of them, one key name
throughout. That consistency is worth keeping and the contract fixes it.

What it lacks is a **code**. Today the string is an English sentence:
`"Not authenticated"`, `"Article not found"`, and `"User not found."` beside
`"User not found"` — differing only by a full stop. A Bengali-first app can
neither show those to a reader nor branch on them safely.

So v1 responses carry both:

    { "error": "Article not found",     // unchanged, for logs and for the web
      "code": "ARTICLE_NOT_FOUND" }     // added, stable forever, what clients branch on

`code` is additive; the web reads `error` and never notices. `CLIENT_TOO_OLD` is
reserved now. This is the cheapest high-value change in the whole document, and
it stops being cheap the moment two apps have shipped without it.

## Deprecation, with dates rather than intentions

- **Within a version: additive only.** The rule above, restated because it is
  the whole basis of the alias.
- **v1 freezes on the day the first store build is submitted.**
- **Sunset:** a version is served for **18 months after its successor ships, or
  until fewer than 1% of that version's requests remain over a rolling 7-day
  window — whichever is later.** Later, not sooner: a quiet month must not be
  allowed to retire a version early while a few thousand readers are still on it.
- A retiring version carries `Deprecation:` and `Sunset:` response headers
  (RFC 9745 and RFC 8594) for at least **180 days** before its sunset date, so a
  client can warn its own user before the server starts refusing.
- Measuring the 1% requires logging `X-Bookween-Client` **from day one**. A
  sunset rule with no measurement is a sunset rule nobody can apply.
- Worked example: v1 ships to the stores in Q1 2027 and v2 ships 2028-06-01 —
  v1 answers until at least 2029-12-01.

## What a native client may rely on

1. **`/api/v1/...` only.** A client calling an unversioned path has taken on a
   promise nobody made to it.
2. **Unknown fields are ignored, never fatal.** A new key must not crash an old
   build.
3. **Unknown enum values fall back to a documented default.** A new
   `notification.type` renders as something, not as a blank row.
4. **An unrecognised status code is treated as the request would have been
   treated before it existed.**
5. **`{ error, code }` on every failure**, with `code` the only thing branched on.
6. **A 426 on any request means stop**, whatever the request was.
