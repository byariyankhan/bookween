# Bookween — Technical Architecture

A text-first social/knowledge platform (writing, essays, long-form discussion). This document is the foundational architecture reference — for the founder and for AI coding agents (Claude, Codex) working in this repo. It is a living document: update it when an architectural decision changes, not just when code changes.

**Philosophy:** build once structurally, scale operationally. Own product logic and data; rent audited infrastructure (crypto, auth protocol implementation, WAF, streaming/search engines, mailbox-provider trust) rather than hand-rolling it or handing away the data that makes it yours.

---

## Revision log

**2026-08-21 (r3) — transactional email: own the application layer, rent SMTP delivery.** Evaluated whether Bookween should self-host its own mail-transfer infrastructure (Postfix + IP/domain reputation management) versus own the email *application* layer while outsourcing final SMTP delivery to a specialist provider. New §13. Unlike every other "own it" decision in this document, this one comes out the other way — reasoning below, because deliverability is a *reputation relationship with third parties* (Gmail, Outlook, Yahoo), not a protocol-implementation problem, and that relationship cannot be shortcut by engineering quality alone.

**2026-08-20 (r2) — infrastructure-replacement stress test.** Three technology decisions changed after re-evaluating specifically for "never replace core infra, not just never rewrite the app":

1. **Behavioral event pipeline: Redpanda (Kafka-compatible) → ClickHouse from Day 1**, replacing the Redis Streams → Postgres design from r1. Postgres was never going to be the long-term home for this data (r1 already said so); going straight to the end-state ingestion technology removes a future migration rather than deferring it. Reasoning in §8.
2. **Search: OpenSearch from Day 1**, replacing the Typesense recommendation from r1. Reasoning in §6 — this is a genuine reversal, explained honestly, not a hedge.
3. **Authentication: a mature, self-hosted, open-source auth library (Better-Auth) persisting into our own Postgres**, replacing the fully hand-rolled session/flow implementation from r1. We still own every row of data and every authorization decision; we stop hand-writing the protocol state machines. Reasoning in §11.

Also added: explicit PostgreSQL read/write consistency rules (§5), and explicit Redis/Redpanda failure-domain boundaries (§7). Both were implicit before and are now specified because "readDb/writeDb split" and "separate Redis instances" are meaningless guarantees until the routing rules are written down.

**2026-08-20 (r1) — Day-1 high-traffic launch.** Original architecture assumed a small early-production launch; revised for significant traffic from day 1 (HA topology, async ingestion, graceful degradation). See prior revision content folded into the sections below.

---

## 0. Where I push back on the brief

1. **Frontend/backend as two separate Day-1 services** — still recommend against it. A single Next.js application, strictly modular internally, scales by replica count the same way a separate API service would; traffic volume doesn't create the need for a second deployable, only external API consumers or a second team does.
2. **Rich text as sanitized HTML** — still recommend against it. Structured JSON (Tiptap/ProseMirror), never stored HTML, eliminates stored-XSS by construction and fits "essays and literature" better than markup soup.
3. **GraphQL** — still skip it. Costs CDN/edge cacheability for public SEO pages, buys flexibility this product's screen set doesn't need.
4. **Don't let "own your infrastructure" become "hand-write your auth protocol."** Security is a top-3 priority and AI agents write substantial portions of this codebase — audited libraries for the flows themselves, not just the crypto primitives. See §11.
5. **New this round — don't let "own your infrastructure" become "run your own mail server."** Transactional email is the one place in this document where owning more than the application layer is a *worse* long-term bet, not a more disciplined one — see §13 for why this is structurally different from every other infrastructure decision here.

---

## 1. Architecture style: modular monolith (one deployable + workers)

Unchanged: **A — modular monolith**, not microservices, not a split frontend/backend.

```mermaid
flowchart TB
    subgraph Edge["Edge — Cloudflare"]
        CF["CDN cache · WAF · DDoS · bot mgmt · Turnstile"]
    end

    subgraph LB["Load balancer, multi-AZ, health-checked"]
    end

    subgraph App["Next.js app — N stateless replicas, autoscaled"]
        RSC["Server Components / Route Handlers"]
        SVC["Service layer, per module\nauth · users · posts · feed · ranking\nsearch · messages · notifications\nmoderation · analytics · security · email"]
        REPO["Repository layer (all SQL here)"]
        RSC --> SVC --> REPO
    end

    subgraph Workers["Worker pools — separate processes, autoscaled per queue"]
        W1["Fan-out / ranking features"]
        W2["Notifications / email delivery"]
        W3["Search indexing"]
        W4["Moderation jobs"]
    end

    subgraph Data["Data plane — separate failure domains"]
        PG[("PostgreSQL — OLTP only\nprimary + standby + read replica\nbehind PgBouncer")]
        RD1[("Redis — cache/session/rate-limit\nHA, own failure domain")]
        RD2[("Redis — BullMQ queues (ops jobs, incl. email)\nHA, own failure domain")]
        RP[("Redpanda — behavioral event stream\nown failure domain, own cluster")]
        CH[("ClickHouse — behavioral/analytics store\nfed from Redpanda")]
        OS[("OpenSearch cluster — search, Day 1")]
        OBJ[("Object storage (R2/S3)")]
        EMAIL[("Specialist SMTP provider\n(Resend → SES/Postmark later if needed)")]
    end

    CF --> LB --> RSC
    REPO --> PG
    SVC --> RD1
    SVC --> OS
    SVC --> OBJ
    SVC -.enqueue ops jobs.-> RD2
    SVC -.produce.-> RP
    RD2 -.jobs.-> Workers
    RP -.sink.-> CH
    Workers --> PG
    Workers --> OS
    Workers -.EmailService.-> EMAIL
    CH -.feature reads.-> SVC
    OBJ --> CF
```

Reasoning for the style itself is unchanged from r1 — microservices remain a scaling-*team* pattern, not a scaling-*traffic* pattern, and nothing here needs independent deployability yet. What's different across rounds is *how many distinct, independently-scaled data technologies* sit behind the one application — each chosen because it's the correct **permanent** home for its data class rather than a placeholder. Email delivery (§13) is the one deliberate exception: a specialist third party, not a technology we run.

---

## 2. Technology choices and why

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere | one language, best AI-agent legibility |
| Frontend | Next.js (App Router) + React | SSR/ISR for SEO; RSC calls services with zero network hop |
| Styling | Tailwind CSS + shadcn/ui (Radix) | build-time only; components live in your repo |
| Backend | Next.js Route Handlers/Server Actions, not a separate service | §1 |
| DB access | Kysely over PostgreSQL (OLTP only) | typed SQL, no hidden engine; Postgres never carries analytics-event or search load |
| Cache/session/rate-limit | Redis, dedicated HA instance | §7 |
| Operational queues | Redis (BullMQ), **separate** HA instance | §7 — ops jobs (incl. email sends) only, not the event firehose |
| Behavioral event pipeline | **Redpanda (Kafka-compatible) → ClickHouse**, from Day 1 | §8 |
| Search | **OpenSearch, from Day 1** | §6 |
| Auth | **Better-Auth**, self-hosted, our own Postgres | §11 |
| Transactional email | **Own the app layer (EmailService, templates, queue, logs, suppression); rent SMTP delivery (Resend)** | §13 — new this round |
| Object storage/CDN | Cloudflare R2 + Cloudflare | no egress fees, WAF/DDoS/bot mgmt included |
| Monorepo | pnpm + Turborepo | shared types, cached builds |
| Infra | Autoscaled containers, multi-AZ, Terraform | §17 |

### Deliberately not using (unchanged from r1, still holds)

NestJS, Prisma, GraphQL, MongoDB-as-primary, Kubernetes-at-launch, Redux, JWT-as-primary-session — reasoning unchanged from prior rounds. Add to this list: **a self-hosted Postfix/MTA as the primary outbound sending path** — see §13 for why this is the one piece of "boring infrastructure" that's genuinely better rented than owned, at every scale this platform is likely to reach.

---

## 3. Frontend architecture

Unchanged. Route-group public/private split, SSR+ISR with edge caching, TanStack Query for authenticated surfaces, Tiptap structured-JSON content through one owned renderer.

---

## 4. Feed & recommendation architecture

Pipeline and interface-boundary design unchanged from r1:

```
Candidate Generation → Cheap Safety/Spam Filter → Feature Calculation
  → Ranking (rule-based now, model-scored later) → Diversity re-rank
  → Final Safety/Quality Filter → Final Feed
```

`FeatureVector` computation reads behavioral aggregates (dwell time, read-completion, exposure history) from **ClickHouse**, and explicit relational signals (follows, likes, blocks) from **Postgres**. The `RankingService`/`FeatureVector` interface boundary is what makes internal changes here invisible to candidate generation, diversity, and filtering.

---

## 5. Database architecture — PostgreSQL as pure OLTP, with explicit consistency rules

**PostgreSQL, managed, HA, scoped specifically to transactional data** — users, profiles, posts, follows, comments, reactions, bookmarks, reposts, conversations, messages, notifications, sessions (if not fully in Redis via Better-Auth), audit log, **email delivery/suppression state (§13)**. The high-volume behavioral event firehose lives elsewhere (§8).

- **Topology:** managed primary + failover standby (Multi-AZ) + ≥1 dedicated read replica, behind PgBouncer (transaction pooling).
- **UUIDv7 primary keys.** Still a decide-once item (§15).
- **Migrations:** linear, forward-only, CI-verified.

### Explicit read/write consistency rules

1. **All writes go to primary. Always.**
2. **A read that returns the result of a write the same request just performed never re-queries at all** — return the row from `INSERT ... RETURNING` / `UPDATE ... RETURNING` directly.
3. **A read that reflects the acting user's own very recent action, on a subsequent request** must be routed to primary, not a replica. Implement as a named `readAfterWrite()` call in the repository layer, distinct from the generic `read()`.
4. **Any other read** — browsing other users' content, general feed reads, public post/profile pages, search, counters/social-proof numbers — is replica-eligible.
5. **Session/auth reads are never served from a Postgres replica.** They go through Better-Auth against Redis/primary.

### Replica lag SLO and health routing

- Target replica lag: well under 100ms in normal operation.
- Alert threshold: sustained lag above ~1–2 seconds.
- Hard cutover threshold: lag exceeding ~5–10 seconds → the app's replica router treats the replica as unhealthy and routes to primary, visibly (logged, alerted).

### Failover behavior

On primary failure: standby promoted automatically (Multi-AZ managed failover). Writes fail fast with a clear, retryable error during the window; every write endpoint that matters is idempotent so client retries never double-apply. Reads continue against surviving replicas — a direct instance of the graceful-degradation principle in §14. This belongs in the pre-launch failure-injection test list (§17).

---

## 6. Search architecture — OpenSearch from Day 1

**OpenSearch is the permanent choice**, not Typesense — reversed from an earlier round specifically because the goal is "avoid changing search technology at all if reasonably possible," not "minimize launch complexity." OpenSearch wins on document-count ceiling, ranking flexibility (which matters more here since ranking is the platform's top priority), and vector-search maturity; managed hosting (AWS OpenSearch Service, Elastic Cloud) closes most of the operational-complexity gap that was Typesense's advantage.

The `SearchService` interface (`index(doc)`, `search(query, filters)`, `remove(id)`) is what makes this choice cheap to revisit even if it's ever wrong — posts/users/topics modules never talk to OpenSearch directly.

---

## 7. Redis and Redpanda — explicit failure domains

1. **Redis — cache/session/rate-limit.** Feed-head cache, Better-Auth session storage, rate-limit counters. HA with automatic failover.
2. **Redis — BullMQ operational queues, a separate instance.** Fan-out jobs, notification delivery, search-indexing jobs, moderation jobs, **email-send jobs (§13)**. Also HA. Low-volume relative to the event firehose, which never touches Redis at all.
3. **Redpanda — the behavioral event stream, its own cluster, its own technology.** Every impression, open, dwell-time, scroll-depth, read-percentage signal is produced here, not into Redis and not directly into Postgres.

**Why Redpanda, not Apache Kafka:** wire-protocol compatible (tooling transfers directly), but a single binary with no JVM/ZooKeeper to hand-operate. If ever needed, the exit is actual Kafka or another Kafka-API-compatible service — a protocol-compatible swap, not a rewrite.

---

## 8. Event architecture — split by data class

**Transactional domain events** (like, follow, comment, publish, report, moderation action) need ACID guarantees and are low volume — written to **Postgres**, synchronously, as part of the normal service-layer transaction. The audit log (§10) is this same category.

**Behavioral/analytics events** (impressions, opens, dwell time, scroll depth, read-%, exploration exposure) are high-volume, no-transactional-requirement, and fuel ranking/analytics:

1. `trackEvent()` produces onto a **Redpanda** topic.
2. A sink streams events into **ClickHouse**, the correct long-term home for this data class.
3. `RankingService` feature computation reads behavioral aggregates from ClickHouse (§4).

Postgres was never the right permanent home for this data class; this design goes straight to the end state instead of a temporary stop.

---

## 9. SEO architecture

Unchanged. Structural via the public/private route split, SSR+ISR, and deterministic metadata from structured content. Semantic URLs, canonical handling, sitemap worker, `noindex` on `(app)`.

---

## 10. Security architecture

Unchanged in its OWASP mapping (Kysely prevents SQL injection structurally, no-stored-HTML eliminates stored XSS, CSRF tokens, the `authorize()` policy-function pattern for IDOR/BOLA, secrets management, audit log, content-sniffed/re-encoded uploads, presigned direct-to-storage uploads, Cloudflare WAF/DDoS/bot-management load-bearing at launch, session validation never served from a Postgres replica).

---

## 11. Authentication strategy — audited library, owned data

**Better-Auth**, self-hosted in-process, persisting every row into our own PostgreSQL via Kysely. Not a reversal on avoiding vendor lock-in or managed identity SaaS (Clerk/WorkOS/Auth0) — those hold identity data outside your own database, which is real lock-in. Better-Auth is a library, not a hosted service.

Audited flows for login/2FA/passkey/OAuth, while keeping full ownership of the user table, the authorization policy layer, and moderation integration.

**Honest trade-off:** Better-Auth is a comparatively young project. Ory Kratos is the more conservative alternative (longer track record, but a real second deployable). Recommendation stands: start with Better-Auth, treat Ory Kratos as the explicit fallback — see §24 for the full risk audit.

---

## 12. File/media architecture

Unchanged. Object storage (R2) + CDN, direct-to-storage presigned uploads, re-encoded avatars/covers, worker-generated OG images.

---

## 13. Transactional email — own the application layer, rent SMTP delivery

**The question:** should Bookween run its own mail-transfer infrastructure (Postfix or similar, dedicated IPs, SPF/DKIM/DMARC, warm-up, blacklist monitoring) for outbound email, or own the email *application* layer while outsourcing final SMTP delivery to a specialist (Resend, SES, Postmark)?

**Direct answer, since one was asked for: rent the delivery. This is the one infrastructure decision in this entire document that comes out differently from the rest — and it's worth being explicit about *why*, because the reasoning doesn't generalize to "always outsource," it's specific to what deliverability actually is.**

### Why this is structurally different from Postgres, Redis, or search

Every other "own it" decision in this document — Postgres, Redis, OpenSearch, Redpanda — is a decision about **technical competence**: can we run this software correctly? The answer is yes, and running it well doesn't depend on any third party's opinion of you. A correctly configured Postgres primary is exactly as good as anyone else's correctly configured Postgres primary.

Email deliverability is not that kind of problem. Gmail, Outlook, and Yahoo do not evaluate whether your SMTP implementation is *technically correct* — SPF/DKIM/DMARC/TLS/reverse-DNS are table stakes that any competent engineer can configure correctly in an afternoon, self-hosted or not. What they evaluate is **whether they trust your specific sending IP and domain**, using opaque, constantly-shifting, ML-driven reputation systems built on:

- sending history and consistency (IP age, volume patterns, sudden spikes read as suspicious)
- aggregate engagement signals across *all* their users who've received mail from you (opens, spam complaints, "not spam" corrections)
- participation in feedback loops and postmaster tools that specialist senders have direct relationships for
- shared-pool reputation, where a new low-volume sender benefits from the accumulated good behavior of thousands of other senders on the same infrastructure

This is a **trust relationship built over time through volume and consistency**, not a protocol you implement once and it's solved. A brand-new self-hosted mail server — even with textbook-perfect configuration — starts at zero and has to earn trust the same way every other new sender does, over weeks to months, with real risk of a single mistake (a bug, a compromised worker, even an unlucky IP-range association) resetting that progress or landing on a blacklist that takes days of manual, low-priority appeal to clear. Specialist providers have spent years building exactly this trust at a scale no single company's transactional volume will ever individually justify rebuilding.

**Verification codes are the worst possible email to risk on this.** They're time-sensitive and completion-blocking — if one lands in spam or gets silently delayed, that specific user is stuck *right now*, with no graceful degradation possible at the product layer once the email itself is the bottleneck.

### What Bookween owns vs. what the provider owns

Your own framing of what to own — `EmailService` abstraction, templates, queueing, retries, rate limiting, delivery logs, bounce/complaint *handling*, suppression lists, preferences, unsubscribe logic, analytics, security-email logic — is correct almost item-for-item, and none of it requires running your own MTA to get:

| Bookween owns (app layer) | Provider owns (delivery layer) |
|---|---|
| `EmailService` interface + templates | SMTP transport, TLS |
| BullMQ queue + retry policy for the *job* | IP/domain reputation, warm-up |
| Rate limiting (business rules, e.g. per-user send caps) | Blacklist monitoring and delisting relationships |
| Delivery-log storage (from provider webhooks) | Feedback-loop registration (ISP complaint programs) |
| Bounce/complaint *state* and what to do about it (suppress, flag) | Bounce/complaint *detection* (DSN parsing, mailbox management) |
| Suppression list (our database, our rules) | Provider-side suppression as a second safety net |
| User preferences, unsubscribe logic | — |
| Email analytics (aggregated from provider events) | Sending-pattern pacing, throttling adaptation |
| Security-email business logic (new-device alerts, etc.) | — |

You lose **nothing** on the "own it" side by using a specialist for delivery — you consume their bounce/complaint events as clean webhooks instead of re-implementing DSN parsing and mailbox operations yourself, which is exactly the kind of low-level protocol-adjacent work this document's "rent audited infrastructure" philosophy already applies to (compare: Kysely renting SQL correctness isn't "not owning your queries" — it's not re-solving a solved problem).

### Interface design — same pattern as `RankingService`/`SearchService`

```
EmailService.send({ template, to, data, category })
  → validate + render template
  → check suppression list
  → enqueue job (BullMQ, same "operational queues" Redis instance as §7)
  → email worker picks up job
  → calls the delivery provider's API
  → provider webhook → delivery-log write → bounce/complaint state update
```

The app **never waits synchronously for SMTP** — a signup completes in Postgres regardless of email-send outcome, matching the graceful-degradation principle already established (§14): if the delivery provider is down, the job retries from the queue; the user's account exists either way. This was already true of the design before this round; nothing about renting delivery weakens it.

Because the provider sits behind `EmailService`, **swapping Resend → SES → Postmark → a different provider later is a configuration change behind an interface, not a migration** — the same pattern that makes the OpenSearch and Redpanda choices low-risk elsewhere in this document.

### Specific points worth naming directly

- **Two self-hosted mail servers are not meaningful redundancy.** Reputation is per-IP. Failing over from a warmed IP to a cold/unused second one doesn't add resilience — it routes traffic to a *worse*-reputation IP exactly when you need reliability most. Real redundancy means continuously splitting volume across multiple warmed IPs, which is precisely what specialist providers already do internally, across pools far larger than one company could justify warming.
- **An external provider as pure disaster-recovery fallback has the same problem in reverse.** A rarely-used fallback path has no warm reputation either, so when the primary fails and you need it, it may perform *worse*, not better. A provider earns its keep by being the normal path, not a break-glass one.
- **Cost is not the constraint at any realistic scale.** Resend/SES pricing is on the order of $0.10–$1 per 1,000 emails; even at 10M+ users this is a rounding error next to the engineering time of building and maintaining reputation infrastructure, and negligible next to the cost of a deliverability incident during a growth spike.
- **Staffing burden is understated by "set it up once."** Deliverability at scale is a specialist discipline — large companies employ dedicated deliverability engineers. This is not a "build once, scale operationally" cost like adding Postgres read replicas; it's an *ongoing* operational tax that grows with volume, which is exactly the kind of burden this document's overall philosophy is trying to avoid taking on.
- **Monitor domain reputation regardless of provider choice**: Google Postmaster Tools and Microsoft SNDS are free and worth using either way — this is a good "own it" action item independent of the delivery decision.
- **Postfix isn't the wrong tool** if a self-hosted MTA is ever justified — it's mature and correct. The argument here isn't about Postfix's quality; it's that even a perfectly run MTA doesn't buy the one thing that actually matters, which is trust already established with Gmail/Outlook/Yahoo.

### Scaling table

| | 10K users | 100K users | 1M users | 10M+ users |
|---|---|---|---|---|
| Delivery | Resend, default pool | Resend, dedicated IP if offered | Consider SES for cost, or Resend/Postmark at higher tier | SES or Postmark at volume pricing; possibly multiple providers for redundancy *between providers*, not between self-hosted servers |
| App-layer ownership | Same `EmailService` interface throughout | | | |
| Staffing | None dedicated | None dedicated | Possibly a deliverability-aware engineer on the team, still not full-time | Worth a dedicated owner, but still consuming a specialist provider's infrastructure, not replacing it |

Nothing in this table ever crosses into "now self-host the MTA" — the honest version of the scale test in §24 is that a specialist provider's *structural* advantage (aggregate trust, ISP relationships) compounds with scale rather than eroding, unlike most infrastructure where "just add capacity" is the right answer.

### Recommendation

**Own the full email application layer. Use Resend as the SMTP delivery provider, swappable behind `EmailService` for SES or Postmark later if cost or specific deliverability needs justify it.** Do not self-host the MTA/reputation layer at any stage this document plans for. This isn't the "easiest to launch" answer chosen for convenience — it's the answer to the same test applied everywhere else in this document: *if Bookween becomes very large, will this still make sense, or is a specialist permanently better at it?* For deliverability specifically, unlike almost everything else here, the specialist's advantage is structural and doesn't erode with your own scale — it compounds with theirs. This doesn't foreclose ever running mail infrastructure in-house; if Bookween someday has the scale and dedicated team to justify it, that's a swap behind an interface already built for exactly this, not a rewrite.

---

## 14. Graceful degradation

Every critical-path call to a non-critical subsystem is async/queued, never synchronous:

- **Search (OpenSearch) down → publishing still works.** Indexing is enqueued, never synchronous with publish.
- **Event pipeline (Redpanda/ClickHouse) down → the entire product still works.** Fully decoupled from every user-facing read/write path (§8's split is what makes this true).
- **Email delivery provider down → the app still works.** Signup/account actions complete in Postgres regardless; email-send jobs retry from the queue (§13).
- **Postgres primary failover → reads continue, writes fail fast and retry safely.** Idempotent write endpoints mean a client retry after a failover-window timeout never double-applies.
- **Health/readiness checks** gate only on core dependencies (Postgres, session-store Redis) — OpenSearch, notification/email workers, and the event pipeline being degraded must never pull a healthy app instance out of the load balancer.

---

## 15. Decisions that are painful to change later — get these right now

1. Primary key strategy (UUIDv7).
2. Session model (opaque, server-side, via Better-Auth against our own Postgres).
3. Domain-event vs. behavioral-event split (§8) — shapes everything downstream in ranking.
4. Content storage format (structured JSON, not HTML).
5. Canonical URL / slug scheme.
6. API contract style (REST + typed schema).
7. Module boundaries (lint-enforced).
8. Experiment-variant tagging on events.
9. Redis topology split (cache/session vs. queues).
10. Search engine choice (OpenSearch) — a reversal already happened once; avoid a second one.
11. Auth library choice (Better-Auth, self-hosted).
12. **`EmailService` interface shape (§13)** — get the abstraction right now so the delivery provider underneath it is genuinely swappable later; retrofitting an interface boundary around code that called a provider's SDK directly everywhere is exactly the kind of thing that's cheap to avoid and annoying to fix.

---

## 16. Safe to postpone

ML ranking model itself (data collection is not postponable — the model is); Kubernetes; multi-region writes; database sharding; a separate API service; microservices for ranking/moderation; real-time transport (websockets); elaborate A/B infra beyond bucket-and-log; **choosing a second email delivery provider for redundancy** (§13 — one specialist provider, used as the normal path, is the right Day-1 and Year-1 answer; multi-provider redundancy is a much-later optimization, not a launch requirement). GraphQL is skipped, not postponed. Self-hosting the MTA is not postponed — it's not planned at all (§13).

---

## 17. Launch topology and scaling path

### Launch topology

| Component | Launch state |
|---|---|
| App tier | Multiple stateless Next.js replicas, autoscaled, ≥2 AZs, behind a load balancer |
| PostgreSQL | Managed primary + failover standby + ≥1 read replica, behind PgBouncer — OLTP only |
| Redis (cache/session) | HA, own failure domain |
| Redis (BullMQ ops queues, incl. email) | HA, separate instance, own failure domain |
| Redpanda | Managed cluster, own failure domain, feeding ClickHouse |
| ClickHouse | Managed, behavioral/analytics store |
| OpenSearch | Managed cluster, from launch |
| Email delivery | Resend, from launch — no self-hosted mail infrastructure |
| Object storage + CDN | R2/S3 + Cloudflare |
| Edge | Cloudflare WAF/DDoS/bot-mgmt/rate-limiting/edge-caching, live at launch |
| Backups | Automated PITR (Postgres) from first deploy; verified restore drill before launch |
| Observability | Full stack live before launch, including Redpanda consumer-lag, ClickHouse ingestion, and email delivery/bounce rate monitoring |

### Load-testing additions

Feed read, publish+fan-out, login/auth burst, search load, viral-spike simulation, failure injection, connection-pool exhaustion, Postgres failover drill, read-after-write correctness, Redpanda/ClickHouse burst isolation, plus: **email-provider outage simulation** — confirm signup/account flows complete normally and email jobs queue for retry when the delivery provider is unreachable.

### Scaling path (same core stack throughout)

| | Launch | Growth | Very large scale |
|---|---|---|---|
| App | Multiple replicas, autoscaled | More replicas | Possibly multi-region reads |
| DB | Primary + standby + 1 replica | More read replicas | Sharding only if genuinely write-bound |
| Search | OpenSearch, small cluster | Scaled out | Same technology, larger cluster |
| Events | Redpanda → ClickHouse | Same | Same technology, more partitions/nodes |
| Ranking | In-process rule-based | Dedicated worker pool | Possibly an extracted ranking service, real model serving |
| Email | Resend | Resend or SES depending on cost/volume | Specialist provider(s) at volume pricing; still never self-hosted MTA |
| Ops | Autoscaled containers | Same, more replicas | Same core stack |

---

## 18. Repository structure

```
/apps
  /web            Next.js app (SSR frontend + Route Handlers = the "backend")
    /src/modules/
      /auth       wraps Better-Auth; owns the user/session schema
      /users  /posts  /feed  /ranking  /search  /messages
      /notifications  /moderation  /analytics  /security
      /email      EmailService interface, templates, suppression logic
  /workers        BullMQ processors, incl. the email-send worker + the Redpanda→ClickHouse sink worker
/packages
  /shared-types   /ui   /config
/migrations
/docs/ARCHITECTURE.md
```

An `/auth` module wraps Better-Auth's server instance and exposes only your own typed functions to the rest of the app. An `/email` module wraps the delivery provider's SDK the same way — nothing outside `modules/email` should import Resend's client directly, so swapping providers later touches one module.

---

## 19. Testing strategy

Unit tests on services, integration tests against real Postgres, contract tests on the Zod schema, Playwright E2E, plus the §17 load/failover/consistency tests as an explicit pre-launch release gate. Email: test `EmailService` against a sandbox/test-mode provider key, never real inboxes in CI.

---

## 20. Observability

Structured logs, OpenTelemetry metrics/tracing through the feed pipeline, Sentry, audit log + alerting, Redpanda consumer-group lag, ClickHouse ingestion/query latency, OpenSearch cluster/index health, Postgres replica lag, and **email delivery rate / bounce rate / complaint rate** as first-class metrics — a rising bounce or complaint rate is an early warning worth alerting on before it becomes a deliverability incident.

---

## 21. Backup / disaster recovery

Postgres PITR + snapshot export + verified restore drill. ClickHouse and Redpanda's own replication/backup stories, confirmed explicitly with the managed providers chosen. Email delivery has no backup/DR concern of its own — it's stateless per-send, and the provider's own infrastructure is theirs to make highly available; Bookween's responsibility is only ensuring queued jobs survive a worker restart (already true of the BullMQ design).

---

## 22. Major technical risks

1. Feed ranking becoming a bottleneck if the `RankingService` interface boundary isn't respected in practice.
2. Duplicate/thin content diluting SEO if canonical URL discipline slips.
3. Spam/bot content outpacing moderation tooling.
4. Auth architecture chosen wrong — the most expensive thing to fix under live users.
5. Event volume outgrowing the batched-ingestion design's assumptions faster than expected.
6. Operating multiple managed data technologies instead of two is real added operational surface, even with everything managed — the direct cost of "never replace core infra."
7. Better-Auth's relative youth as a project — see §24.
8. **A future well-intentioned "let's bring email in-house to save cost" decision, made without revisiting §13's reasoning.** Flagging explicitly because deliverability failures are often invisible until they're serious (email silently going to spam looks identical to "working" until someone checks open rates), unlike most infra failures that page someone immediately.

---

## 23. Implementation order

1. Repo scaffolding + module-boundary lint + CI + migration pipeline + Redpanda/ClickHouse and OpenSearch cluster provisioning.
2. Auth (Better-Auth, wrapped in `modules/auth`) + users/profiles.
3. **`EmailService` interface + Resend integration**, wired to at least the signup-verification template — needed early since auth/onboarding depends on it, and getting the interface right before more call sites exist is cheaper than retrofitting it.
4. Posts (structured content, revisions) + public pages with full SSR/SEO.
5. Follow graph + reverse-chronological feed (fan-out-on-write).
6. Event tracking wired through `trackEvent()` → Redpanda the moment the feed exists.
7. Rule-based `RankingService`.
8. Comments, reactions, bookmarks, reposts.
9. Search indexing wired through `SearchService` → OpenSearch.
10. Notifications + messages (now with `EmailService` available for email-notification channels, not just in-app).
11. Moderation tooling.
12. Discovery/trending, diversity/exploration.
13. Observability + security hardening.
14. **Launch-readiness gate**: full §17 load/failover/consistency test suite, including the email-provider-outage simulation, passed.
15. Scale-out infrastructure beyond launch topology, as usage demands.

---

## 24. Rewrite/replacement-risk audit — with residual risk named explicitly

| Component | Replacement risk at large scale | Notes |
|---|---|---|
| PostgreSQL (OLTP) | **Very low** | Scoped to transactional data only |
| Next.js / modular monolith | **Very low** | Scales via replicas |
| Better-Auth | **Low, the one real "might reconsider" item** | Project-maturity risk, not a scale risk; bounded fallback to Ory Kratos already identified |
| Structured-JSON content storage | **Very low** | Chosen to avoid a future format migration |
| UUIDv7 keys | **Very low** | Chosen to avoid a future key migration |
| REST + Zod contract | **Very low** | No scale-driven reason to move to GraphQL |
| OpenSearch | **Low** | Scale ceiling well past anything realistic here |
| Redpanda | **Low, specifically hedged** | Kafka-wire-protocol compatibility means any exit is a protocol-compatible swap |
| ClickHouse | **Very low** | Correct long-term home for this data class |
| Social graph as relational Postgres tables | **Low, one honest caveat** | Deep multi-hop graph features at extreme scale may eventually want an additive precomputed read path alongside Postgres |
| Module boundaries / repo structure | **Low, conditional on enforcement** | Only at risk if the lint-enforced boundary is disabled or ignored |
| **Email delivery provider (Resend)** | **Very low, and explicitly by design** | The provider is swappable behind `EmailService` at any scale (§13) — this is the one component where "replacement" is actively expected to be *easy* and *fine*, precisely because we never coupled the application to a specific provider's SDK. What's **not** at risk of needing replacement is the *decision to use a specialist at all* — that holds at every scale in §13's table. |

**Bottom line:** every component in this stack has a low or very-low probability of needing outright replacement at any realistic future scale, with two explicitly named exceptions: Better-Auth's project maturity (a people/maintenance risk with a bounded fallback), and the email delivery provider itself (expected to change zero or more times, by design, without ever threatening the architecture around it).

---

## 25. Updated final stack

Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, as a strict modular monolith. **PostgreSQL** (managed, HA) as pure OLTP with explicit read-routing rules — Kysely for all queries. **Two separate HA Redis instances** for cache/session and operational queues (including email jobs). **Redpanda → ClickHouse**, from Day 1, for the behavioral-event pipeline that feeds ranking. **OpenSearch**, from Day 1, for search. **Better-Auth**, self-hosted inside the app, persisting into our own Postgres, for authentication. **Resend**, behind an owned `EmailService` interface, for transactional email delivery — application layer (templates, queue, logs, suppression, preferences) fully owned; SMTP delivery and IP/domain reputation rented, permanently, from a specialist. Cloudflare R2 + CDN + WAF for media and edge protection. UUIDv7 keys, structured-JSON content, REST + Zod, no GraphQL, no microservices, no separate API service, no self-hosted mail server.

The through-line across every revision of this document: own the interface, keep the implementation swappable, and rent the infrastructure where a specialist's advantage is structural rather than just a matter of engineering effort. Transactional email is the clearest example of that last clause in the entire architecture — everywhere else in this document, "own it" wins because the problem is technical competence; here, "rent it" wins because the problem is trust earned over time by someone else, and no amount of correct engineering substitutes for that.
