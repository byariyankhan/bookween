# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN corepack enable

FROM base AS deps
WORKDIR /repo
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /repo
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/web/node_modules ./apps/web/node_modules
COPY . .
RUN rm -rf PSD figma

# NEXT_PUBLIC_* vars get statically inlined into the JS bundle at `next
# build` time, not read at container runtime — the compose file's
# `environment:` block (which this stage never sees) is the wrong place for
# them. Docker build args are the only way to get them into this stage;
# docker-compose.yml's `web` service passes this one through as a build arg
# for exactly that reason. Confirmed this was missing entirely before:
# NEXT_PUBLIC_SITE_URL was set in production's .env but every build still
# baked in the `undefined` fallback, silently pointing every share link at
# localhost.
#
# The default here matters on its own, separate from that fix: this same
# `builder` stage doubles as the base for the `migrate` service (`target:
# builder`), which has no reason to pass this arg at all — an ARG with no
# default becomes an *empty string* when nothing supplies it, not
# `undefined`, so `process.env.NEXT_PUBLIC_SITE_URL ?? fallback` in app code
# never kicks in and `new URL("")` throws, crashing that build outright
# (confirmed: this exact thing happened the moment the arg was added to the
# Dockerfile without also being declared on both compose services).
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
RUN pnpm --filter web build

# Next's standalone output tracer drops @swc/helpers' esm/ subfolder when the
# package is reached through pnpm's symlinked store (confirmed: the full
# node_modules here has esm/, but .next/standalone's traced copy doesn't) —
# a known class of Next.js + pnpm standalone-tracing gap. Everything else that
# needs @swc/helpers resolves to this one real (non-symlink) copy, so patching
# it here fixes every consumer. (busybox `cp` on alpine doesn't support GNU's
# `src/.` copy-contents trick reliably, so copy the esm/ dir explicitly.)
RUN src=$(echo node_modules/.pnpm/@swc+helpers@*/node_modules/@swc/helpers) && \
    dest=$(echo apps/web/.next/standalone/node_modules/.pnpm/@swc+helpers@*/node_modules/@swc/helpers) && \
    echo "src=$src dest=$dest" && \
    ls "$src" && \
    cp -r "$src/esm" "$dest/esm" && \
    ls "$dest"

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /repo/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /repo/apps/web/public ./apps/web/public
COPY --from=builder --chown=nextjs:nodejs /repo/apps/web/.next/static ./apps/web/.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["node", "apps/web/server.js"]
