# How Bookween works

Claude's working reference for this codebase. **This describes the system as
it is now, not how it got here.** It replaced a 9,675-line chronological work
log on 2026-09-07, at the founder's instruction: the log had grown to six
times the size of anything anyone read, and most of it described work that
later changed. `git log` is the history. This file is the map.

Keep it that way. When something here stops being true, edit the line —
do not append a dated entry underneath it.

**Commit identity (founder's rule):** author every commit as
`Claude <noreply@anthropic.com>`. This is GIT identity only.

---

## The stack, as actually installed

Next.js 16.3.1 (App Router, React 19), TypeScript, Tailwind v4. PostgreSQL
via Kysely (76 migrations, 0000-0075, `src/server/db/migrations/`). Redis via ioredis,
used only for rate-limit counters. Better-Auth 1.7.1 for sessions.

96 API route files carrying 114 operations, 87 pages, 58 server modules, 38
test files (vitest, unit-only — no database, no network). Of the 87 pages, 70
are the site and 17 the dashboard; 48 of the site's 70 read the database
directly through a server component, which is why most screens have no JSON a
phone could parse. Those counts are not maintained by hand — run
`node packages/api-contract/bin/inventory.mjs` and they are regenerated.

**Two workspace packages sit beside the app** (`packages/`), and nothing in
`apps/web` imports either. `design-tokens` compiles this app's own stylesheet
with this app's own Tailwind and emits the same values as Kotlin and Swift, so
the native apps cannot drift from the web. `api-contract` describes every
operation, the live channel, push, entitlement, versioning and native auth.
Both run in the deploy pipeline: a design value that moves without being
carried across fails the build, and so does an operation served without a
contract entry, or a contract entry naming a field that exists nowhere the
handler can reach.

External services: **Cloudflare R2** (three buckets — public media, private
verification documents, private database backups), **Resend** (transactional
email), **Paddle** (payments, Merchant of Record).

**No analytics, and no third-party tracker of any kind.** Google Analytics
was removed on 2026-09-07 at the founder's instruction, along with its CSP
allowances and the `@next/third-parties` dependency. The site therefore
needs no cookie-consent banner for tracking, and the Privacy Policy's
promise of "appropriate choices for non-essential tracking" is kept by there
being none. Do not add an analytics script back without deciding the consent
question first.

Deliberately NOT used, despite what an older architecture document specified:
OpenSearch, Redpanda/Kafka, ClickHouse, read replicas, background workers.
None were ever built. Search is Postgres `ILIKE`; there is no event pipeline
and no job queue. If you need a scheduled job, there is nowhere to put one —
say so rather than assuming a runner exists.

---

## Authentication and account state

Better-Auth with email + password, sessions in our own Postgres. Sign-up
collects name, email, password, date of birth and gender.

**Email verification is mandatory and enforced in one place** — `src/proxy.ts`
(this Next version's name for middleware). Better-Auth issues a full session
the moment sign-up succeeds, *before* the OTP is entered, so nothing except a
per-request check makes verification mean anything. The gate covers page
routes *and* `/api`:

- Pages: an unverified session is redirected to `/verify-email`.
- API: an unverified session gets a JSON **403**, never a redirect (a
  `fetch()` follows a 302 and parses an HTML login page as JSON).
- `src/lib/public-api-routes.ts` lists the exemptions with reasons.
  `/api/auth/` is load-bearing — it is where verification *happens*, so
  gating it would trap the account in the state the gate checks for.
  `/api/admin/` is exempt because the dashboard runs a separate auth system.

Verification codes are **7 digits**, 5-minute expiry, 3 attempts. Password
reset uses the same OTP mechanism. **Nothing in this app sends an auth
link** — a token in a URL travels through history, the address bar and the
next request's Referer. Better-Auth's own link-based reset and `changeEmail`
are deliberately disabled rather than merely unused, so a second, weaker way
in cannot be reached by anyone who knows the endpoint.

**One real inbox, one account.** `src/server/email-identity.ts` canonicalises
addresses (strips `+suffix` everywhere, strips dots on Gmail) and blocks a
collision at sign-up *and* in a `user.update.before` hook — the hook is the
unbypassable half, because the write that moves an address happens far from
the request that asked for it.

**Onboarding is a gate, not a wizard.** Interests, languages and location are
required; `proxy.ts` redirects to the first missing step and closes the steps
once all three are answered. It derives this from the answers themselves, not
a stored "onboarded" flag, so the two cannot disagree.

**Suspension** sets `user.status` and deletes every session in the same
transaction; `auth.ts`'s `session.create.before` hook refuses to issue a new
one. `proxy.ts` re-reads status per page request so reinstating is immediate.

### The dashboard is a separate auth system

`dashboard.bookween.com` — `adminUser` / `adminSession`, its own email +
password, scrypt hashing, opaque 32-byte session tokens. **A site session
grants nothing here, whatever it is.** Mandatory TOTP (RFC 6238, implemented
in `src/server/admin-totp.ts` against the spec's own test vectors, with a
`totpLastStep` replay guard), ten single-use recovery codes, and a rolling
15-minute lockout at 5 failures per email / 20 per IP. Enrollment is
two-step: the secret lives in a short-lived `adminSetup` row until a real
code proves the authenticator holds it.

Three independent layers guard it — `proxy.ts`, every admin page, every
`/api/admin/*` route — and none trusts that another ran. On the main domain
`/admin` answers a stealth **404**; `ADMIN_HOST_ONLY=1` makes that
unconditional. Adding a colleague goes through Team & Access, which requires
a step-up (password + live TOTP or a recovery code), so a stolen session
cookie cannot mint an admin.

---

## The Reach Engine (feed ranking)

`src/server/feed-ranking.ts` is the one scorer; `src/server/home-feed.ts`
orchestrates. Two independent halves:

**Global reach** — `postScore`, the same for every reader:
`(1 + ln(1+E)) / (1 + age_h/72)^1.3`, where E is a weighted engagement sum
(open 1, meaningful read 3, completed 5, like 6, bookmark 10, reader comment
14, author reply 8, share 12). Self-engagement never counts. Recomputed
on demand when older than 15 minutes, behind a `pg_advisory_xact_lock`.
`SCORE_VERSION` is bumped when the formula changes so mixed rows are
detectable.

**Per-reader personalization** — multipliers on top, clamped 0.35–2.5 so no
reading of a reader can bury the feed:

- **Topic affinity**, the main signal. Every act is weighted (meaningful read
  1, completed 2, like 3, comment 3, bookmark 4, share 4, dislike −5), rolled
  onto the article's match tags, damped by a symmetric log curve so the first
  few signals move the feed a lot and the hundredth barely does. 180-day
  window. Comments count once per post. Own posts excluded.
- Onboarding interests ×1.25/tag, follow ×1.2, impression fade ×0.6 per
  unclicked show.

**One dislike is not a verdict on a topic** — the penalty only opens once the
reader has disliked ≥2 posts carrying that tag. **Dislikes are per-reader and
never global**, so a coordinated group cannot bury a post for everyone.

Hard filters (never scores) — **for signed-in readers only**: their chosen
languages, hidden posts, read-rest (90 days after a meaningful read, 14 after
a bare open), impression-rest (4 shows / 14 days), never your own posts. Page composition
caps at 2 posts per author and 4 per category, with a backfill in pure score
order when the catalogue is too thin. Every 8th slot goes to the
least-exposed eligible candidate.

**Signed-out visitors get a composed feed, not a filtered one.**
`src/lib/visitor-language.ts` decides which languages lead, strongest signal
first: what they chose in the feed's language bar → what they have actually
read (a cookie of article languages, written by the view endpoint) → a
*non-English* `Accept-Language` → the country in Cloudflare's `CF-IPCountry`.
English is added alongside whatever is local, capped at 3 cards of a 24-card
page. Nothing is ever excluded — an article in another language moves down
the page, and once the leading language runs out the held-back ones follow,
so the feed is never empty. When no signal says anything, nothing is
narrowed: the guess is never invented.

The ordering exists because the obvious version is wrong. In Bangladesh the
Android default locale is `en-US`, so an English header is nearly no
information — which is why it loses to the country. And a large part of the
Bengali-reading world lives in the Gulf, Malaysia, the UK and the US, so
geolocating them hands exactly the wrong language to the readers who most
need the right one — which is why what they *read* outranks both. The
language bar above the feed states the guess out loud and corrects it in one
tap, because no ordering of signals fixes a visitor we simply guessed wrong
about. All of it lives in that browser's own cookies: no row, no profile,
nothing stored about who read what.

This replaced a ×1.25 score boost that never worked: a popular English
article outscores a good Bengali one by far more than 25%, so the intent
never survived contact with the ranking. A cap decides an outcome; a boost
only nudges one.

**There are no manual feed controls.** The card's ✕ and the "show me
more/less" row were removed: the reader's activity already says it. The
signed-out language bar is not one of these — it is the only way to correct a
guess we made about someone who has told us nothing.

**Open question for the founder:** a signed-in reader's chosen languages are
a *hard* filter, so a bilingual who ticked only Bengali can never discover an
English article, and the signed-out feed is now the more generous of the two.
Making it a cap there as well would change every existing reader's feed, so
it is a product call, not a code cleanup — deliberately left alone.

---

## Writing and publishing

Articles are **Tiptap JSON** in `post.content`, rendered server-side through
`generateHTML` with a shared extension list (`src/lib/tiptap-content.ts`) so
the editor and the renderer cannot drift.

**The reading screen is assembled in one place**, `src/server/article-view.ts`,
and both `/article/[slug]` and `GET /api/v1/articles/[slugOrId]` call it. That
extraction is what lets a native app read an article at all: a server component
emits HTML and nothing a phone can parse, so until it existed the most
important screen in the product had no API. Do not copy the assembly into a
second caller — two readers of the same article that drift is exactly what this
shape prevents, and the member-only truncation is one of the things they would
drift on. The API returns the Tiptap document rather than HTML by default
(`?include=html` for the markup) so the app renders natively, and carries
`publishedAt` as ISO beside the web's pre-formatted `publishedDate`, because a
Bengali UI cannot show "September 1, 2026". Raw HTML is never stored or
rendered, which is what keeps stored XSS off the table structurally.

Publishing requires a title of 40–100 characters, a category, a language, at
least one topic, and alt text whenever there is a cover image.
`src/lib/publish-validation.ts` returns **every** failure at once. Slugs come
from the title through a Unicode-safe slugifier (Bengali titles keep Bengali
slugs; NFC-normalised on both write and lookup). Re-publishing keeps the slug
and original date. SEO keywords are extracted from the article on publish
(`src/lib/seo.ts`) unless the writer set their own.

The content taxonomy lives in the database (`contentCategory`,
`contentTopic`) with an admin screen — deactivating a category stops it being
pickable and publishable immediately, no deploy. Published posts keep a
retired slug as inert history.

Only verified writers write. `src/server/writer-gate.ts` is the single
definition, re-reading `profile.verifiedCategory` fresh per request, used by
the editor pages, the draft save, the image upload and publish alike.

`PUT /api/articles/[id]/draft` is a **partial update** and an upsert
(`ON CONFLICT`) — it writes only the keys actually present. It used to write
every column on every call, which meant the publish screen's saves erased the
title and body.

---

## Membership, money and moderation

**Paddle as Merchant of Record.** Writers set their own monthly price in USD
(`profile.membershipPriceUsdCents`); readers subscribe; the webhook is gated
by an HMAC over the raw body with a timing-safe compare and a replay window,
verified before the payload is parsed. `paymentEvent` rows make redelivery a
no-op.

**Every amount is a row** in `earningsEntry` — signed cents, a kind, a
description, an `availableAt`. A balance is a `SUM`. There is no update path:
a mistake is corrected with a compensating row, never by editing history.
That is what makes a balance defensible when someone disputes it. Writers
keep 80%; membership payments sit pending 14 days as a chargeback buffer;
refunds and chargebacks write a negative row. Marking a withdrawal paid
writes its own negative row in the same transaction as the status change —
without that, paid money returned to the available balance forever.

Access after cancelling runs to `currentPeriodEnd`. Member-only articles are
truncated **server-side** (`teaserFromContent`) — the rest is never
serialised into the response in any form, so deleting the paywall in dev
tools reveals only the teaser. Verified search and answer crawlers get the
full text with `isAccessibleForFree: false` declared in the page's JSON-LD;
they are identified by reverse-DNS or published IP list, **never by
user-agent alone**.

### Messaging

1:1 only (`conversation` / `conversationParticipant` / `message`). A
stranger's first message is a **request** until answered; replying accepts
it. A block severs messaging both ways. Deleting a conversation deletes it,
and every message in it, for **both** people.

Every read and write checks `conversationParticipant` first — a
non-participant gets a 404 from the thread, the stream and the typing ping
alike. **The admin dashboard never queries the message table**, and messages
are not reportable (only articles and comments are), so no staff path reads
them either.

**Live, not polled.** `GET /api/messages/{id}/stream` is Server-Sent Events
over Redis pub/sub (`server/message-events.ts`): a message, a typing signal
or a read mark arrives in tens of milliseconds instead of on the next
four-second tick. The poll is still there and still correct — it runs only
while the stream is not connected, so a dead Redis or a proxy that eats the
stream costs latency, never delivery. The route sends `X-Accel-Buffering:
no` (nginx buffers proxied responses by default) and a 25s heartbeat
(nginx closes an idle upstream at 60s, Cloudflare at 100s); both are what
let this ship without an nginx change.

A listener never receives its own events — the stream filters by the
subscriber's user id, so a sender does not get its own message echoed back
as a duplicate bubble or light up "Seen" for reading its own thread.

Typing is published and **stored nowhere**: there is no column for it and
should not be. Read receipts reuse `conversationParticipant.lastReadAt`,
marked on open AND when a message arrives into an open thread — but only
when `document.visibilityState` is `visible`, because a "Seen" that lights
up while the tab sits in the background is a false statement to the sender.

**Messages are end-to-end encrypted** (0074, `lib/message-crypto.ts`).
ECDH P-256 → HKDF → AES-GCM, one key pair per **device**, generated in the
browser as a **non-extractable** CryptoKey in IndexedDB. The server stores
only public points (`userMessageKey`, keyed by user AND device since 0075) and
ciphertext; a `pg_dump` of a conversation contains no readable text, which is
the test that proves it.

**One person, several devices** (0075). 0074 gave every person one key and said
so: a second device replaced the row. That was the right trade while a browser
was the only client, and wrong the day an app ships — a reader with a phone and
a laptop would find that whichever device opened a thread most recently owned
the key, and the other silently stopped being able to read anything encrypted
afterwards. No error, no banner.

So a message is encrypted **once** under a random per-message content key, and
only that key — 32 bytes, whatever the message length — is wrapped per device
into `messageEnvelope`. Encrypting the body per device instead would store a
long message once per device; this way each extra device costs one small row.
`message.senderDeviceId` says which device sealed it, and every reader — the
sender included — opens the envelope addressed to itself by deriving against
that device. The sender wraps for itself too: one extra envelope, and a read
path with no special case.

A message with `senderDeviceId` null was written before 0075 and still decrypts
through the old user-level pair — the row that used to be called `legacy`.

**A device id must be unique across PEOPLE, and for a week it was not.** 0075
backfilled the id `legacy` onto every key row that already existed and browsers
adopted it, so two different people's browsers answered to one name.
`messageEnvelope` is keyed by `(messageId, deviceId)` with no user in it, so
they collided on a single row: the server kept the first envelope and dropped
the second, and the browser that lost was handed a content key sealed to
somebody else's device. It read "This message can't be opened on this device"
on messages its owner's own phone had just sent. That is what a shared name
costs, and `message-device-names.test.ts` pins it.

So a browser still answering to `legacy` now mints an id of its own, KEEPING
its key pair, and publishes it with `replaces` — the server renames the row it
already owns rather than leaving an orphan beside it. The old name travels on
as `previousDeviceId`: envelopes written under it were sealed to the same key,
so the thread and the list ask for both (`?formerDeviceId=`, two LEFT joins
coalesced — never one `deviceId in (...)`, which would return each message
twice). Nothing sealed to that browser is lost; only the name on the door
changed.

The peer's pre-0075 row therefore can no longer be found by its NAME. Both
readers try the peer's devices in turn, the one still called `legacy` first.
Only one holds the old pair, and a wrong one fails closed.

The envelopes already lost to the collision cannot be recovered — the row that
was dropped was never written. Those messages stay unreadable on the browser
that lost them, and the thread says so.

**A newly authorized device reads forward, never backward, and that is the
design.** It receives envelopes for messages sent after it was authorized and
for none before. This is a security property, not a shortfall to be closed: it
means authorizing a device — or an attacker who obtains one — grants no
retroactive access to a conversation's history. Adding a phone opens a window
from that moment on; it does not hand over everything ever said.

Do not track it as a gap, and do not "fix" it by re-wrapping history for a new
device. That would be the feature this deliberately does not have, and building
it would mean a device that is compromised tomorrow can read everything from
before it existed.

The thread says so in the reader's own words. When a conversation holds any
message this device was never addressed (`sentBeforeThisDeviceWasAuthorized`
in `src/lib/messages.ts` — encrypted, sealed by a known device, no envelope
for us), `MessageThread` draws one notice above the list:

> Bookween is built to protect your privacy.
>
> For security, this device can only access messages sent after it was
> authorized. Earlier messages remain unavailable on this device.

That copy is the founder's, word for word. It is not an error state and must
not be dressed as one — no red, no warning icon, no "failed". Each affected
bubble reads "Sent before this device was authorized", which is a different
sentence from "This message can't be opened on this device": the second is a
browser that lost its own key (site data cleared), and conflating the two
tells a reader their history is gone when it is not.

What the device screen must say when it is built: authorizing a device opens a
window from now on. That is a statement of what the reader has turned on, not an
apology — and the screen does not exist yet (`GET /api/v1/me/devices` and its
DELETE do).

P-256 and not X25519 because X25519 only reached Chrome in 2025 and is
missing from older Android WebViews — most of this audience. The IV is
random per message and generated inside `encryptMessage`, never passed in.

What it does NOT do, and must be said rather than implied: **no forward
secrecy** (one key per conversation, no ratchet), and **no protection
against a compromised server** — a web app serves its own JavaScript, so a
server that chose to could ship key-stealing code. It protects against a
stolen database, a leaked backup, and anyone with VPS access. That is the
realistic threat, and until 0074 all three succeeded.

**A lost key is lost history, permanently.** No backup, no recovery, no
passphrase — the founder's explicit choice (2026-09-08), and the direct
consequence of a key the server cannot restore. Clearing site data or
changing browser starts a new key; messages encrypted to the old one show
"This message can't be opened on this device".

Messages written before 0074 stay plaintext and stay readable — nobody had
a key when they were written, so they cannot be converted. `message.encrypted`
is the honest record of which is which.

Three things the encryption forced, each worth keeping:
- The conversation-list preview is decrypted **in the browser**
  (`use-preview-decryption.ts`, one bulk key fetch), because the server
  cannot write a preview for text it cannot read.
- The recipient's key is re-checked while absent (10s) and re-derived when
  it CHANGES (60s). Without the first, a thread opened before the other
  person ever logged in would send plaintext forever; without the second, a
  sender would keep encrypting to a key the recipient replaced.
- If encryption is ready and encrypting fails, the send is **abandoned**. A
  message the sender believes is protected must never go out in the clear.

**Moderation is a real action.** Resolving a report either removes the
content — through `src/server/content-removal.ts`, the one shared definition
of "this content is gone", also used by the author's own delete — or dismisses
it. Either way every reporter is notified, and on removal the author is too.
All open reports on the same target resolve together. Decision notifications
render as from "Bookween", not from the staff member who decided.

Author verification: an application with private documents (their own R2
bucket, no public access, staff-proxied), an append-only audit log, and an
atomic conditional `UPDATE` so two reviewers cannot double-decide.

---

## Security posture

- **CSP** built in one place (`src/lib/csp.ts`) and sent by both
  `next.config.ts` and `proxy.ts`. A middleware-set header *replaces* the
  config one, so the admin branch carries the full policy, not just its
  stricter `frame-ancestors`. It is a containment policy, stated honestly:
  `script-src` keeps `'unsafe-inline'` because Next boots hydration through
  inline scripts and the static pages are baked at build time.
- **Rate limiting** — `src/server/rate-limit.ts`, fixed window in Redis, one
  pipelined round trip. Signed-in callers count by user id, anonymous by IP.
  The IP comes from `X-Real-IP`, else the **last** `X-Forwarded-For` entry;
  taking the first (the common mistake) makes every per-IP limit forgeable in
  one header. When Redis is unreachable it falls back to in-process counting,
  never to no limit, behind a 10-second circuit breaker.
- **Uploads** are validated by magic bytes, never the client's declared
  content type; 4 MB cap in one shared constant.
- **Nothing leaks through an error screen.** `src/app/error.tsx` and
  `global-error.tsx` show the reader a written page and Next's opaque
  `digest`, never a message or a stack — the real error stays in the
  container log, which is where it is useful.
- Security headers, HSTS, and a `nosniff`/`no-store`/`DENY` set on every
  dashboard response including the ones middleware terminates itself.

---

## Infrastructure

One Hostinger VPS. Docker Compose (`infra/docker-compose.yml` → `web`,
`postgres`, `redis`, plus a `migrate` service built from the Dockerfile's
`builder` stage). nginx terminates TLS via certbot; Cloudflare proxies the
apex, so nginx reads `CF-Connecting-IP` from Cloudflare's published ranges.

**Deploy is `.github/workflows/deploy.yml`**, on push to main: a `checks` job
(shadowing-lockfile refusal, ssh-quoting check, architecture invariants,
frozen-lockfile install, typegen, tsc, eslint, vitest) then a `deploy` job
that SSHes in, `git reset --hard origin/main`, builds, runs migrations, and
recreates `web`. `paths-ignore` skips `**/*.md`, `docs/**` and `vps-ops.yml`
— but deliberately **not** `infra/**` (the manual apply copies from the VPS
checkout that only a deploy updates) and **not `deploy.yml` itself**.

`vps-ops.yml` is the hands for everything else — read-only modes
(`diagnose`, `disk-report`, `dns-report`, `check-*`) are the intended path.
`backup-watch.yml` and `uptime-watch.yml` run on GitHub's schedule for the
same reason: a machine cannot report that it never woke up. The uptime one
asks `GET /api/health` (Postgres + Redis, both really round-tripped) and
`GET /` from outside the VPS, three times before it believes a failure — a
deploy legitimately makes production unreachable for a moment. It alerts
twice over: `alert.sh` mails through the VPS's Resend key, and the job fails
so GitHub mails too, which is the path that still works when the VPS is the
thing that is down. Hourly, because this repository is private and every run
bills Actions minutes; any free uptime service pointed at the same endpoint
gives minute-resolution for nothing.

Backups: nightly `pg_dump` at 03:00 Dhaka plus a pre-migration snapshot on
every deploy, 14 days local / 35 offsite in their own private bucket, with a
restore actually exercised on each run.

`apps/web/scripts/check-architecture.mjs` holds three invariants a green
build must not lose: no client `page.tsx`/`layout.tsx`, every API route
checks a session or is on an explicit public allowlist, and no client
component runtime-imports `@/server/*`.

**Two more gates run in CI, and both fail the deploy before it starts.** They
are easy to forget because they live outside `apps/web`:

```
node packages/design-tokens/bin/generate.mjs --check
node packages/api-contract/bin/inventory.mjs --check
```

The token check compares the generated Kotlin, Swift and JSON against the
web app as it now is, and the census inside `tokens.json` counts where each
value is used — so *adding a className that reuses an existing value* makes
it stale too, not only introducing a new value. Tailwind scans PROSE as well
as code: the word "ring" inside a comment compiled the `ring` utility and
made the check stale with no class anywhere in the diff. If the census grows
a utility you did not write, search your own comments before your markup. Run the generator without
`--check` and commit the result. Deploy 303 died on exactly this: a Tailwind
class added to `message-thread.tsx` with no regeneration, and the whole
deploy skipped.

---

## Standing decisions — do not "fix" these back

- **Never fabricate data.** An honest zero beats a plausible-looking number.
  Screens with no backend say so rather than showing an invented figure.
  This is why there is no "avg time on page" (nothing measures it), no
  fake SLA, and no `<meta name="keywords">`.
- **One card site-wide.** `components/feed/post-card.tsx` renders every
  article everywhere. Do not fork it per screen.
- **One component, responsive** — not a mobile tree and a desktop tree in the
  same document. That split shipped four real bugs (an author who could
  delete an article on a phone but not a laptop, a desktop reader who could
  not report a comment, `id="comments"` four times on one page).
- **A writer's Following count is nobody's business** — the writer profile
  shows Articles and Followers only.
- Follow targets writers; friend requests target readers. Writers keep
  existing friendships and may accept a pending request, but cannot receive
  new ones.
- Reading Activity is public, on purpose (the founder's call: it encourages
  reading). Bookmarks are not.
- No `@handle` concept exists and none is planned. Profiles are `/id/{code}`,
  where code is name + global registration number (the founder's own account
  is the one digit-free exception).

---

## Gotchas that have actually bitten

Each of these cost real time or shipped a real bug. They are here so they
cost it once.

- **`pkill -f "next dev"` kills your own shell** (exit 144). Kill by pid.
  This has happened three times.
- **`docker compose exec -T` inside an `ssh bash -s` heredoc eats the rest of
  the script from stdin**, through any depth of nesting. Add `</dev/null`.
  It once made a backup step go green without running its restore test.
- **A single quote inside a single-quoted `ssh` argument** ends the argument;
  the remainder is echoed, not executed, and the step still passes.
  `scripts/check-ssh-quoting.py` now fails the build on it.
- **`NEXT_PUBLIC_*` is inlined at build time.** Setting it in `.env` alone
  does nothing — the Dockerfile's builder stage needs it as an `ARG` too. An
  `ARG` with no default becomes an empty string, which is not `undefined`, so
  `??` will not catch it; use `||`.
- **A Tailwind class butted against a template interpolation is never
  emitted** — silently, with a green build. Leave a space before `${`.
  Utilities beginning with a digit are escaped in the built CSS
  (`.\32 xl\:…`), so grepping for `2xl:` finds nothing and lies to you.
  Verify against the built stylesheet, not the class list.
- **A token added to `:root` but not to the `@theme` block generates no
  utility at all** — again silently.
- **Every export of a `"use client"` module becomes a client reference** when
  a server component imports it. Shared class-name constants must live in a
  file with no `"use client"`, or they render as serialized function source.
- **A route-level `loading.tsx` flushes the shell before the page runs**, so
  `notFound()` can change the UI but not the status. That is how two pages
  answered 200 for content that did not exist.
- **Postgres timestamps hold microseconds; a JS `Date` holds milliseconds.**
  Compare a cursor tuple inside SQL rather than round-tripping it.
- **Date-only fields must be built with `Date.UTC(...)`.** The local
  constructor shifts the calendar date by the machine's offset — invisible on
  a machine whose offset happens to hide it, wrong in a UTC container.
- **`grep` that finds nothing exits 1**, which under `set -euo pipefail`
  kills the script instantly with no output. End such helpers in `|| true`.
- **`git push origin main` is refused** by this environment's safety check.
  Landing on main goes through a PR merged immediately — same pipeline, one
  extra step. Those PRs are the merge vehicle, not a review process.
- **Local `node_modules` drifts from the lockfile** in this container, in
  both directions. It has masked a vulnerable dependency from every local
  test and separately broken sign-up locally while production was fine. When
  a dependency behaves oddly, check the installed version against the
  lockfile before anything else.
- **`better-auth` is pinned to an exact `1.7.1`** — see the comment above the
  config in `src/server/auth.ts`. From 1.7.3 it stops writing
  `account.issuer`, which migration 0002 made `NOT NULL`, and refuses to
  start. Nothing in CI catches it, because that check needs a live database
  and the `checks` job has none.
- **A green deploy proves the build compiled, not that anything works.**
  Check that the image and container are actually new, and test the real
  behaviour. Production once served stale code for hours behind a green tick.

---

## Known gaps, stated honestly

- No payout provider is connected. Withdrawal requests, the ledger and the
  admin decision flow are built and provider-neutral; money does not move.
- No background job runner. Score refresh is on-demand; anything that wants a
  cron has nowhere to live.
- **Notifications are in-app only, on purpose** (founder's call, 2026-09-07:
  the email budget is small). A reader learns about a reply, a friend
  request or a moderation decision by returning to the site. Do not "fix"
  this by wiring Resend into `createNotification`.
- The offsite backup upload logs a `501 NotImplemented` on its first attempt
  each night and succeeds on the second. Left alone deliberately: the retry
  is doing its job, the cause cannot be reproduced without touching the one
  system that protects the data, and quieter logs are not worth that risk.
- Messages sent BEFORE 2026-09-08 are still plaintext in Postgres and in
  the backups. They cannot be encrypted after the fact and deleting them is
  a decision for the founder, not a cleanup.
- E2E has no forward secrecy and cannot protect against a compromised
  server — see the messaging section for what it does and does not cover.
- Search is `ILIKE` over Postgres. Fine at this volume, not at ten times it.
- Tags have no identity of their own — a tag is a string that appears in some
  post's arrays, so tag "follower" counts are honestly zero.
- The home feed has no pagination beyond its own "load more"; hubs page by
  `?page=N`.
