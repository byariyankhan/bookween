# packages/

Shared ground between the web app and the two native apps.

Nothing here is imported by `apps/web`. That is deliberate for Phase 0 — the
brief was to prepare, not to change production behaviour — and it is also the
reason both packages verify themselves against the web rather than being
verified by it.

| Package | What it is |
| --- | --- |
| `design-tokens` | Compiles the web app's stylesheet with the web app's own Tailwind and emits the same values as Kotlin and Swift. |
| `api-contract` | The one description of the HTTP API, the live channel, push, entitlement and versioning that all three platforms are built against. |

Both are dependency-free and both run in the deploy pipeline's `checks` job:

```
node packages/design-tokens/bin/generate.mjs --check
node packages/api-contract/bin/inventory.mjs --check
```

## Why a monorepo rather than three repositories

The API contract changes in three places at once or it is not a contract. Split
across repositories, a response field gains a meaning in one and the other two
find out from a bug report — and on mobile a bug report arrives after the build
is already on phones that will not be updated.

The same argument decides the token package. Its whole value is that a colour
changing in `globals.css` fails a build until the Kotlin and Swift carry it. In
another repository it could only ever notice on a schedule, which is another way
of spelling "eventually, by accident".

## The shape this is heading toward

```
apps/
  web/            Next.js — live, unchanged
  android/        Kotlin + Jetpack Compose        (Phase 2)
  ios/            Swift + SwiftUI                 (Phase 4)
packages/
  design-tokens/  colours, sizes, type — generated from apps/web       ✅
  api-contract/   endpoints, realtime, push, entitlement, versioning   ✅
infra/            compose, nginx — unchanged
```

`apps/android` and `apps/ios` do not exist yet and should not be created before
there is code to put in them. An empty directory in a repository is a promise
nobody made.

Gradle and Xcode builds do not belong in `pnpm-workspace.yaml` — they are not
Node packages, and pnpm has nothing useful to say about them. They will have
their own workflows, gated on the same two checks above so that a native build
cannot go green against a token file the web has already moved past.
