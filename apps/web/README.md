# Bookween — web app

Next.js 16 (App Router) + TypeScript + Tailwind v4, PostgreSQL via Kysely,
deployed to a single VPS under Docker Compose. Not a Vercel deployment.

## Running it locally

Needs PostgreSQL and Redis reachable on `127.0.0.1:5432` / `6379`. From the
repository root, `pnpm db:tunnel` forwards both from the VPS; a local
Postgres works equally well. Then, from this directory:

```bash
pnpm db:migrate     # apply migrations
pnpm dev            # next dev --webpack, on :3000
```

`--webpack` is deliberate: Turbopack's PostCSS subprocess crashes on
Windows here, leaving the dev server stale and unreachable rather than
failing loudly. `pnpm build` uses the normal default.

Environment lives in `.env.local` (gitignored): `DATABASE_URL`, `REDIS_URL`,
`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, plus the R2,
Resend and Paddle credentials for the features that need them. Each of those
integrations degrades to an honest error when its key is absent, so most of
the app runs without them.

## Checks

Everything the deploy pipeline runs, plus the two it cannot:

```bash
pnpm exec tsc --noEmit
pnpm exec eslint src
pnpm test                      # vitest, unit-only, ~1s
node scripts/check-architecture.mjs
pnpm exec knip
NODE_USE_ENV_PROXY=1 pnpm build
```

`NODE_USE_ENV_PROXY=1` is needed for `next/font`'s Google Fonts fetch, which
ignores `HTTPS_PROXY` on its own.

## Where things are

- `src/app/` — routes. `(public)/` is the site, `admin/` the dashboard.
- `src/components/` — UI only; never touches a database.
- `src/server/` — domain logic, database access, external adapters.
- `src/lib/` — pure helpers, safe on either side.
- `src/proxy.ts` — this Next version's name for middleware. The
  verification, onboarding, suspension and dashboard gates all live here.

## Read next

- `CLAUDE.md` — the founder's standing rules on deployment and data. Read
  first; they are rules, not defaults.
- `AI_HANDOFF.md` — how each subsystem actually works, and the gotchas that
  have already cost this project time.
- `../../docs/ARCHITECTURE.md` — the shape and the reasoning.
- `../../docs/design/` — product principles and the screen → file map.
