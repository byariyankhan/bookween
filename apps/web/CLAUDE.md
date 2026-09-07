@AGENTS.md
@AI_HANDOFF.md
@DESIGN_HANDOFF.md

# Deployment and infrastructure — the founder's standing rules

Set 2026-09-07. These are not defaults to weigh against convenience; they
are the rules. Where one blocks you, say so and stop — do not route around
it. (They live in this file rather than AGENTS.md because `next dev`
rewrites AGENTS.md on its own.)

## GitHub is the source of truth

Every application code change goes: **repository → validated → committed →
pushed → merged to main → deployed by the existing GitHub Actions
pipeline.** Nothing else deploys.

**Never edit application source files on the VPS.** `/opt/bookween/src` is
the VPS's own checkout, and the deploy resets it with `git reset --hard
origin/main` — an edit made there is discarded on the next deploy, silently,
and until then production is running code no commit describes.

Validation before pushing means the checks the pipeline runs plus the ones
it cannot: `tsc --noEmit`, `eslint src`, `vitest run`,
`node scripts/check-architecture.mjs`, `knip` (from `apps/web`), and
`NODE_USE_ENV_PROXY=1 next build`.

`deploy.yml` carries `paths-ignore` for `**/*.md`, `docs/**` and
`vps-ops.yml`, so a docs-only merge runs no deploy at all. **Anything else
does** — a code change means a full build, migration and
`up -d web --force-recreate` on merge. Say so before merging one.

`infra/**` and `deploy.yml` itself are deliberately NOT ignored: the manual
infra apply copies from the VPS checkout that only a deploy updates, and a
pipeline change should be exercised by the pipeline.

## Infrastructure tracked in the repo changes in the repo first

These are versions of record, not copies:

| Repo path | Lives on the VPS at |
| --- | --- |
| `infra/docker-compose.yml` | `/opt/bookween/docker-compose.yml` |
| `infra/nginx/bookween` | `/etc/nginx/sites-available/bookween` |
| `infra/nginx/bookween-dashboard` | `/etc/nginx/sites-available/bookween-dashboard` |

Change them in the repo, then apply through the approved manual procedure
in `infra/README.md` (`nginx -t` and `docker compose config -q` gate every
apply). `vps-ops` mode `check-infra-drift` proves the two still agree.

## Secrets are never committed

`/opt/bookween/.env` and everything in it — database and Redis passwords,
`BETTER_AUTH_SECRET`, Resend, R2, Paddle — stays off git, permanently.
The tracked compose file spells credentials as `${PG_PASS}` / `${REDIS_PASS}`
for exactly this reason. A credential that reaches a chat message or a
workflow log is **burned**: say so and have it rotated.

`/etc/nginx/conf.d/cloudflare-real-ip.conf` is deliberately untracked too —
it is generated from Cloudflare's own published ranges, so a tracked copy
would report drift every time they add one.

## Never mutate the production database without explicit approval

Not for testing, not to verify a fix, not "just to check". Prefer, in
order: **read-only queries** → **a throwaway/test database** → **fixtures**
→ **a transaction that rolls back**.

And report honestly which of those you used. A verification that seeds
rows, reads them back and deletes them is **not read-only** — describe it as
what it is, name the database it ran against, and say so even when that
database was a local throwaway.

## Never mutate production infrastructure without explicit approval

No restarting, deleting, reconfiguring or otherwise changing production —
containers, nginx, DNS, certificates, the VPS itself. The one exception is
the already-approved deployment pipeline doing its own job.

Direct VPS access is for **auditing, logs, diagnostics, deployment
verification, and explicitly approved configuration changes** — nothing
else. Read-only `vps-ops` modes (`diagnose`, `disk-report`, `dns-report`,
`media-report`, `host-key-report`, `check-*`) are the intended path; the
`apply-*` and `clear-*` modes are not, without asking first.

Remember the VPS is **not Bookween's alone** — `joinasr.io` and
`api.joinasr.io` are served by the same nginx. Anything at the host level
has a blast radius beyond this product.
