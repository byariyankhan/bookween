# Production infrastructure

The two things that define how bookween.com actually runs — the compose
file and the nginx server blocks — used to exist only on the VPS. Losing
that disk meant rebuilding both from memory. These are the versions of
record.

| Repo file | Lives on the VPS at |
| --- | --- |
| `docker-compose.yml` | `/opt/bookween/docker-compose.yml` |
| `nginx/bookween` | `/etc/nginx/sites-available/bookween` |
| `nginx/bookween-dashboard` | `/etc/nginx/sites-available/bookween-dashboard` |

Both nginx files are symlinked into `sites-enabled/`. `nginx.conf` itself
is the untouched distro default and is deliberately not tracked.

## These files hold no secrets, on purpose

Every credential comes from `/opt/bookween/.env`, which is not in git and
never will be. The live compose file writes the database and Redis
passwords out inside `DATABASE_URL` and `REDIS_URL`; the copy here uses
`${PG_PASS}` and `${REDIS_PASS}`, the same variables postgres and redis
are already started with, so compose interpolates it to the identical
string.

## Keeping them honest

A file in git that has quietly diverged from the running one is worse
than no file at all, because it invites you to trust it. Run **`vps-ops`
mode `check-infra-drift`** to compare. It compares the compose files
*after* interpolation, so the templated credentials above are proven
equivalent rather than assumed, and it redacts before printing any diff.

## Applying a change

Deliberately manual — nginx and compose changes can take the site down,
and neither belongs in the automatic push-to-deploy path:

```sh
# compose
cp /opt/bookween/docker-compose.yml /opt/bookween/docker-compose.yml.bak-$(date -u +%Y%m%d%H%M%S)
cp /opt/bookween/src/infra/docker-compose.yml /opt/bookween/docker-compose.yml
cd /opt/bookween && docker compose config -q && docker compose up -d

# nginx
cp /etc/nginx/sites-available/bookween /etc/nginx/sites-available/bookween.bak-$(date -u +%Y%m%d%H%M%S)
cp /opt/bookween/src/infra/nginx/bookween /etc/nginx/sites-available/bookween
nginx -t && systemctl reload nginx
```

`nginx -t` and `docker compose config -q` before the reload are the whole
safety net — never skip them.

## One generated file is deliberately not tracked

`/etc/nginx/conf.d/cloudflare-real-ip.conf` is written by `vps-ops` mode
`apply-cloudflare-real-ip` from Cloudflare's own published address ranges.
It is not in git because its contents legitimately change upstream, and a
tracked copy would report drift every time Cloudflare adds a range.
`diagnose` reports whether it is present and how many ranges it trusts.

It matters because the domain is proxied: without it nginx sees a
Cloudflare edge server as the client, and every per-IP rate limit counts
the whole internet as a handful of callers.

## Certbot owns some of these lines

Every line marked `# managed by Certbot` was written by certbot, not by
hand. Renewal can rewrite them, which is a normal source of drift: if
`check-infra-drift` reports a change only in those lines after a renewal,
update the copy here rather than pushing the old one back.
