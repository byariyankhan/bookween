# How a native app signs in

The web uses a Better-Auth session cookie. A phone needs a credential it can put
in the Android Keystore or the iOS Keychain, revoke per device, and present on a
connection a browser API cannot make.

Everything below was read from the pinned package on disk, not from
documentation. **Implemented and verified** — `bearer()` is registered in
`apps/web/src/server/auth.ts`, and `apps/web/scripts/verify-bearer-auth.mjs`
drives every claim on this page against a running server with no cookie at
all. Where the first draft of this page guessed, the harness corrected it;
those corrections are marked below.

---

## The decision

**The apps use the same Better-Auth session row the web uses, presented as
`Authorization: Bearer <session token>`, enabled by adding `bearer()` to the
plugins array in `apps/web/src/server/auth.ts`.**

No second credential. No JWT. No refresh token. No new table. One line.

### Why one line is enough

`bearer` ships in the pinned 1.7.1 — verified on disk at
`dist/plugins/bearer/index.mjs`, not assumed from a changelog. Its `before` hook
fires only when an `authorization` header is present, and it injects the token
as the session cookie **into Better-Auth's own request context**.

Which means every one of the 110 `auth.api.getSession({ headers })` call sites
resolves a bearer session with **no change to any route file**. So does
`proxy.ts`'s API branch. So does the SSE route. They all hand Better-Auth the
raw headers already, and that turns out to be the property that makes this cheap.

Rate limiting comes along too: `rateLimitIdentity` keys by `u:${userId}` for a
signed-in caller and falls back to IP otherwise, with no cookie assumption
anywhere.

### The flow, end to end

1. **Sign in** through the existing `/api/auth/sign-in/email`. Two credentials
   come back and they are **not the same string** — assuming they were is the
   first mistake to avoid:

   | Where | Shape | Example |
   | --- | --- | --- |
   | body `token` | the raw session-row token | `eVYBD3rJ…U1` |
   | `set-auth-token` header | the signed cookie value, `token.signature` | `eVYBD3rJ…U1.dVzcyF7…=` |

   Either works as `Authorization: Bearer …` — verified, both forms. Keep the
   raw one: it is the value in `session.token`, so a support question about a
   device can be answered by looking the row up.
2. **Store it** in EncryptedSharedPreferences backed by the Android Keystore, or
   the iOS Keychain with `kSecAttrAccessibleAfterFirstUnlock` and
   `ThisDeviceOnly`.
3. **Send it** as `Authorization: Bearer <token>` on every call. No cookie.
4. **There is no refresh flow.** The token does not rotate. `/get-session`
   slides `expiresAt` forward 30 days once the session is more than `updateAge`
   (24 hours) into its window. The app's only obligation is to reach the API at
   least once every 30 days. Nothing to schedule.
5. **Sign out** is `POST /api/auth/sign-out` with that device's token, which
   deletes exactly that `session` row and leaves every other device signed in.

   **It needs a body.** `Content-Type: application/json` and `{}`. A bodyless
   POST is answered `415 Content-Type is required`, and a JSON content-type
   carrying nothing is `400 Invalid JSON in request body`. Neither error
   mentions authentication, so an app that posts an empty sign-out looks to
   its author like a broken token. The first draft of this page said "with
   that device's token" and stopped there; the harness found the rest.

### The SSE stream needs no change

The web keeps `EventSource` and its cookie. A native client opens the same
`GET /api/messages/[conversationId]/stream` with a plain HTTP client,
`Authorization: Bearer …` and `Accept: text/event-stream`, and does its own
reconnect on the `retry: 3000` hint.

**Never `?token=` in the URL.** `EventSource` cannot set headers, which is the
usual reason people put the token in the query string — but a native HTTP client
has no such limit, so the constraint that motivates it does not exist here. A
token in a URL reaches history, access logs and the next request's `Referer`,
and this codebase has already refused exactly that for password-reset and
email-change links.

### What registering it changes for the web: nothing

The plugin's `after` hook adds a `set-auth-token` header to auth responses, so
it is fair to ask whether the web now hands the session token to JavaScript
that could not read it before. It does not: **Better-Auth already returns the
raw token in the sign-in and sign-up response body**, with or without this
plugin. Checked by commenting `bearer()` out and re-running the harness — the
body-token assertions still passed while every bearer assertion failed. The
session cookie stays `HttpOnly` either way, and the header appears only on the
response to a request that carried the credentials in the first place.

## What was rejected

- **A JWT** via the `jwt` plugin (also present). Revocation kills it. Suspension
  today deletes every `session` row in the same transaction that sets
  `user.status`, and that is what makes suspension instant. A stateless JWT
  keeps working until it expires.
- **A separate app-token table with a hand-rolled `Authorization` reader.** It
  would have to be called from all 110 `getSession` sites plus `proxy.ts`, and
  every future route would be a place to forget it. The entire design of
  `proxy.ts` and `public-api-routes.ts` exists to make that class of omission
  impossible; a parallel auth path re-opens it.
- **A cookie jar in the native HTTP client.** It works, and the credential then
  lives in the platform cookie store rather than the Keystore or Keychain —
  which is the one thing the requirement actually names.
- **`multi-session`.** The wrong feature despite the name: it is several
  *accounts* in one browser, selected by cookie name. One account on several
  devices is already how Better-Auth works — one `session` row per sign-in.
- **`device-authorization`.** The OAuth device-code flow for a TV showing a code
  you type on your phone. No screen in v1 wants it, and it costs a migration.
- **`one-time-token`.** Present, no migration needed, but it is a three-minute
  handoff, not a credential. Worth remembering for "open this in the app" from a
  signed-in web session; it cannot be what the app stores.
- **Upgrading Better-Auth.** Nothing needed here is missing from 1.7.1, so the
  upgrade would be all cost: the `account.issuer` NOT NULL cliff that migration
  0002 created, which no CI check can catch because it needs a live database.
  **The pin blocks nothing about this decision.**

## Two traps in Better-Auth's own session endpoints

Both would pass a local test and fail in production, which is why they are
written down rather than discovered.

- **`/list-sessions` cannot build the device screen.** It runs behind
  `freshSessionMiddleware` with a default `freshAge` of 86400s, not overridden
  in `auth.ts`. Any session older than 24 hours gets `403 SESSION_NOT_FRESH` —
  which is every real device-list request. It works perfectly the day you build
  it, on a session you just created, and is broken by the next morning.
- **`/revoke-session` addresses the target by its `token`.** Building a device
  list on it means shipping other devices' live credentials to the client.

So the device screen is a first-party route: `GET /api/v1/me/devices` returning
the caller's own `session` rows — `id`, `createdAt`, `updatedAt`, `expiresAt`,
`ipAddress`, `userAgent` — and **never** the `token` column, with
`DELETE /api/v1/me/devices/[id]` deleting one row when its `userId` matches the
caller.

## Three states the app must tell apart

Conflating any two of these produces a loop the web does not have.

| Response | Means | The app must |
| --- | --- | --- |
| **200** | fine | — |
| **403** with the verification message | the session is valid; the email is not verified | send the reader to the verification screen |
| **401** | the `session` row is gone — signed out elsewhere, expired, or **suspended** | wipe the stored token and show sign-in |

The 403 is not hypothetical. Better-Auth grants a full session the moment
sign-up succeeds, *before* the OTP is entered, and `proxy.ts` then answers
nearly every API call with a JSON 403. On the web the reader is redirected to
`/verify-email` and never notices. An app that treats that 403 as a generic
error, or worse as a reason to sign out, strands every new reader on their first
launch.

Retrying a 401 is equally wrong: a suspended device would hammer the endpoint
forever.

## Risks, stated plainly

- **Per-IP rate limiting on `/api/auth/*` is the sharpest operational risk, and
  it is a Bangladesh-specific one.** `app/api/auth/[...all]/route.ts` passes no
  user id — the file says so: *"Counted per IP, never per session."* So GET is
  `authOther`, **120 requests per 60 seconds shared by every caller on that
  IP**, and sign-in is 20 per 300 seconds.

  Behind a carrier NAT, thousands of readers share one address. Every app launch
  calls `/get-session`. The comment reasons that "a busy real visitor can never
  trip it", which is true of one browser on a home connection and not of an app
  audience on mobile data. **This is already true for the web today**; the app
  makes it likely to bite. Keying by session user when a bearer token is present
  fixes it, and changes web behaviour, so it is Phase 1.

- **A token that never rotates is a 30-day bearer credential if it leaks.**
  There is no rotation mechanism in 1.7.1 to reach for, so revocation is the
  answer — which is why the device list is Phase 1 work rather than a nice-to-
  have. `revokeSessionsOnPasswordReset: true` already covers the reset path.

- **`bearer()` at its default `requireSignature: false`** signs an unsigned
  token itself and then verifies its own signature, so a random string fails at
  the database lookup rather than at the signature check. That is the same
  exposure the raw session token already has. It does mean the server must not
  later flip `requireSignature: true` without the app switching to the signed
  `set-auth-token` form **in the same release**.

- **Adding the plugin is itself a production change**, which is why it is not in
  Phase 0: its `after` hook matches every endpoint and adds `set-auth-token` and
  `Access-Control-Expose-Headers` to any response that sets a session cookie —
  including the web's sign-in, sign-up and refresh. Nothing is newly exposed
  (the sign-in body already carries `token`), but it is a change and it should
  not ride along inside a phase whose whole promise is that nothing changed.

- **Bearer does not make the SSE stream a background transport.** One connection
  per open conversation, nothing delivered while the app is backgrounded. Push
  is still the cover for that, and this decision must not be read as replacing it.

- **None of this was exercised against a running server.** Every finding is read
  from source in the pinned package and this repository. Confirm `bearer()`'s
  behaviour under this exact config with one live request before the Phase 1
  change is trusted.
