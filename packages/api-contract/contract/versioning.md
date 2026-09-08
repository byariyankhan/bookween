# Versioning, for an API that will outlive the app calling it

The web has no version problem. It ships new JavaScript on every load, so the
client and the server are always the same age.

An APK is not like that. Once it is on a phone it calls the endpoints it was
built against, and it keeps calling them until its owner chooses to update —
which some never will. On the audience Bookween is built for, a two-year-old
build on a phone that is out of storage is not an edge case.

Everything below follows from that one asymmetry.

---

## The decision

**Mobile gets its own versioned namespace, `/api/v1/...`. The existing `/api/...`
routes are left exactly as they are and remain the web's.**

Not because the paths need to differ, but because the *promises* do:

- `/api/...` may change whenever the web changes, because both halves deploy
  together. That freedom is worth keeping.
- `/api/v1/...` may only ever change **additively** — a new optional field, a new
  endpoint, a new enum value a client is told to ignore when unknown. A field is
  never removed, renamed, or given a new meaning. When that is no longer enough,
  `/api/v2/...` is created and v1 keeps working.

Sharing one namespace would put those two promises on the same URL, and the
stricter one would lose. The first time a web change needed a response field to
mean something new, it would either be blocked by a two-year-old Android build
or it would silently break it. Neither is a decision anyone would make
deliberately; it is what happens when the question is never asked.

### What was rejected, and why

- **Header versioning** (`Accept-Version: 1`, or a custom header). It works, and
  it is invisible: it does not appear in an nginx access log, so "which version
  is this reader's app calling" cannot be answered from the logs during an
  incident, and a single call site that forgets the header silently gets
  whatever the default is. A version belongs in the request line.
- **No versioning, additive discipline only.** This is what the API does today
  and it is fine while the only client redeploys itself. It fails the first time
  a field must change meaning rather than merely appear, and by then there is no
  way to add versioning retroactively to the builds already installed.
- **Rewriting `/api/v1/x` to `/api/x` in `next.config.ts`.** Cheap, and wrong for
  exactly the reason the split exists: a rewrite makes the two identical
  forever, so the moment `/api/x` changes, `/api/v1/x` changes with it and the
  promise is broken without anyone editing a file called v1.

## How it is built without touching the web

The 55 operations a native client can already use should not be written twice.

The shape is: move each handler's body into a function under `@/server/`, and
have both `app/api/x/route.ts` and `app/api/v1/x/route.ts` call it. The web's
route file keeps its path, its exports and its behaviour byte for byte; it just
delegates. Where v1 needs to differ, it stops delegating and keeps its own.

**That refactor is Phase 1, not Phase 0.** It edits files under `apps/web`, and
Phase 0 changes no production behaviour. What Phase 0 fixes is the decision, so
that Phase 1 is transcription rather than design.

## Telling an old app to update — which must exist in the first release

This is the one piece that cannot be added later. An app that does not already
know how to be told "you are too old" can never be told.

So from the very first build:

**Every request from a native client carries its identity:**

    X-Bookween-Client: android/1.0.0 (build 100)
    X-Bookween-Client: ios/1.0.0 (build 100)

**The server may answer any request with:**

    426 Upgrade Required
    { "error": "This version of Bookween is no longer supported.",
      "code": "client_too_old",
      "minimumBuild": 142,
      "storeUrl": "https://..." }

**And the app must, from v1.0.0, handle a 426 on any call** by showing an update
screen and going no further. A build that treats 426 as a generic failure is a
build that can only ever be retired by waiting for its users to leave.

The same envelope carries a softer signal — a `warning` an app may show once and
dismiss — so an update can be encouraged for months before it is required. But
the hard stop has to be there from the start, unused, like a fire door.

## The error envelope, and the one thing it is missing

Every failure in this API already returns `{ error: string }` — 344 of them,
one key name throughout. That consistency is worth keeping and the contract
fixes it.

What it is missing is a **code**. Today the string is an English sentence:
`"Not authenticated"`, `"Article not found"`, `"User not found."` and `"User not
found"` — the last two differing only by a full stop. A Bengali-first app cannot
show any of those to a reader, and cannot branch on them safely.

So `/api/v1/...` responses carry both:

    { "error": "Article not found",     // unchanged, for logs and for the web
      "code": "article_not_found" }     // added, stable forever, what clients branch on

`code` is additive. The web reads `error` and never notices. This is the single
highest-value change in the whole versioning story and it costs nothing.

## Deprecation, with dates rather than intentions

- A version is supported for **at least 12 months** after its successor ships.
- A version is removed only once the share of active installs still calling it
  is below **1%** — measured, not assumed, which means the client header above
  has to be logged from day one.
- Removal is announced in-app, through the same `warning` channel, for at least
  **90 days** before it happens.
- `/api/...` — the web's namespace — is exempt from all of this, and must never
  be called by a shipped app. That is the whole point of the split.

## What a native client may rely on

1. **`/api/v1/...` only.** A native client that calls an unversioned path has
   taken on a promise nobody made to it.
2. **Unknown fields are ignored, never fatal.** Every client parses
   permissively; a new field must not crash an old build.
3. **Unknown enum values fall back to a documented default.** A new
   `notification.type` must render as something, not as a blank row.
4. **`{ error, code }` on every failure**, with `code` the only thing branched on.
5. **A 426 on any request means stop**, whatever the request was.
