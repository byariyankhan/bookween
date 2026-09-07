# Bookween — architecture

What this system actually is. Rewritten 2026-09-07: the previous version was
a pre-build design document (r1–r3, written before most of the code existed)
that specified OpenSearch, Redpanda, ClickHouse, read replicas and background
workers. **None of them were ever built**, and a document describing a system
nobody implemented is worse than none, because it gets believed.

For how each subsystem behaves, see `apps/web/AI_HANDOFF.md`. This file is
the shape and the reasoning behind it.

---

## Shape: one deployable

A modular monolith. One Next.js application serving both the public site and
the admin dashboard, one PostgreSQL database, Redis for rate-limit counters,
all on a single VPS under Docker Compose.

This is a deliberate fit to the actual load, not a stepping stone anyone is
mid-way through. At this volume a queue, a search cluster and a replica set
would each be a failure domain bought before the problem it solves. The
modularity that matters is *inside* the app: `src/server/*` holds the domain
logic, route handlers stay thin, and nothing in `src/components` reaches a
database. Splitting a module out later is a deployment change, not a rewrite.

**Not built, on purpose:** OpenSearch (search is Postgres `ILIKE`), any
Kafka-shaped event pipeline, ClickHouse, read replicas, and any background
job runner. There is nowhere to put a cron — the feed's score refresh is
computed on demand behind an advisory lock instead. If a future task needs a
scheduled job, that runner has to be built first; do not assume one exists.

## Own the data, rent the specialists

The rule the stack is chosen by: **own every row and every authorization
decision; rent only the things whose difficulty is a relationship with a
third party rather than a protocol to implement.**

So Postgres holds everything and is the single source of truth. Auth uses a
mature library (Better-Auth) persisting into *our* Postgres, rather than a
hosted identity provider — we stop hand-writing session state machines
without handing anyone else the user table.

Three things are rented, each for the same stated reason:

- **Resend** for SMTP delivery. Deliverability is a reputation relationship
  with Gmail, Outlook and Yahoo — it cannot be shortcut by engineering
  quality. We own the application layer (templates, the OTP flow, what
  constitutes a send); the provider owns the last hop, behind one module
  (`src/server/email.ts`) that degrades to a logged code when unconfigured.
- **Cloudflare R2** for object storage, in three buckets with different
  exposure: public media, private verification documents, private database
  backups. A "private-looking" key prefix inside a public bucket is not
  private, which is why they are separate buckets rather than separate paths.
- **Paddle** as Merchant of Record. Bookween is the sole seller everywhere;
  writers are revenue-share content partners, never merchants. The app's
  entire contract with a provider is create-checkout / cancel / webhooks,
  behind `src/server/payments/` — so a Bangladeshi rail later is an adapter,
  not a rework.

## Content is structured, never HTML

Article bodies are stored as Tiptap/ProseMirror **JSON** in `post.content`
and rendered server-side through a shared schema. Nothing stores or renders
raw user HTML.

Two reasons, and the second is the one that lasts: stored XSS becomes a
structural impossibility rather than a sanitiser you have to keep correct;
and the archive stays re-renderable. A decade of essays kept as HTML is a
decade of one particular renderer's output. Kept as a document tree, it can
be rendered into whatever comes next.

## Money is a ledger

Every amount is an immutable signed row in `earningsEntry`. A balance is a
`SUM`. There is no update path and no stored balance column: a mistake is
corrected with a compensating row, never by editing history.

This is the property that makes a balance defensible when a writer disputes
it — every cent can be traced to the event that created it. It also removes a
whole class of concurrency bug, because nothing races to mutate a total.

## Security posture

Authorization is re-derived per request from the database, never trusted from
a session object or a client claim. The two auth systems are genuinely
separate: a site session grants nothing on the dashboard, whatever role it
carries.

Defence is layered rather than single-point — the dashboard is guarded
independently by middleware, by every page, and by every route handler, and
none assumes another ran. Content-Security-Policy is built in one place and
sent by both senders. Rate limiting counts signed-in callers by user id and
anonymous ones by IP, and fails to *stricter* behaviour (in-process counting)
when Redis is unreachable, never to no limit.

Specifics — the CSP's honest limits, the OTP rules, the X-Forwarded-For
rule, upload validation — are in `AI_HANDOFF.md` under "Security posture".

## Degradation

Each dependency has a stated behaviour when it is down, and none of them
takes the site with it:

| Down | Behaviour |
|---|---|
| Redis | rate limits fall back to per-process counting; nothing else uses it |
| Resend | sends fail closed in production; sign-up still creates the account |
| R2 (media) | existing images 404; uploads report a real error |
| R2 (verification) | document upload answers 503; the rest of the app is unaffected |
| Paddle | checkout and cancel fail loudly; reading and writing are untouched |
| Postgres | the site is down. It is the source of truth; there is no read path around it |

## Repository

```
apps/web/                 the application
  src/app/                routes (public site + /admin dashboard)
  src/components/         UI only — never touches a database
  src/server/             domain logic, db access, external adapters
  src/lib/                shared pure helpers, safe for client or server
  src/server/db/migrations/   74 numbered migrations, append-only
  scripts/                architecture tripwires, data generators
infra/                    docker-compose + nginx, the versions of record
docs/                     this file, design rules, investor briefs
.github/workflows/        deploy, vps-ops, backup watchdog
```

Applied migrations are never edited — a mistake is corrected by a new one.

## Testing and CI

Unit tests only (vitest, 35 files): no database, no network, so the whole
suite runs in about a second and can gate every deploy. Coverage is chosen by
where this project has actually had bugs — Bengali slugs, the last-entry
X-Forwarded-For rule, the paywall teaser, email canonicalisation, magic-byte
sniffing — not by chasing a percentage.

Three architecture invariants are enforced as a build step
(`apps/web/scripts/check-architecture.mjs`): no client `page.tsx`/`layout.tsx`,
every API route checks a session or is on an explicit public allowlist, and no
client component runtime-imports `@/server/*`. Each is a property the tree
holds today and must not lose silently.

## Known limits

Single VPS, so a host failure is downtime. No read replica, no CDN in front
of the app itself (Cloudflare proxies the domain), no job runner, no
alerting beyond backup failure. Search will need a real engine well before
the database does.

These are stated rather than solved because at current volume each would add
a failure domain and an operational burden for no user-visible gain. Revisit
when there is traffic that argues otherwise — not before.
