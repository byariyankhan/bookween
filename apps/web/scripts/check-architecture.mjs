// Architecture tripwires, run in the deploy workflow's `checks` job.
//
// Each rule here is a property this codebase actually holds today,
// verified by measurement (2026-09-01, prompted by a "most Next.js
// projects get this wrong" article the founder asked to be checked
// against). A green build must not be able to quietly lose any of them:
//
//   1. No app/**/page.tsx or layout.tsx is a client component. Pages fetch
//      on the server and hand data down; interactivity lives in leaf
//      components. A "use client" page turns its whole subtree into a
//      client bundle and moves its data fetching into the browser.
//   2. Every app/api/**/route.ts checks a session (site or admin) — or is
//      one of the routes listed below as DELIBERATELY public. Adding a new
//      public route means adding it to that list in the same commit, which
//      is the point: exposure becomes a visible decision, not an omission.
//   3. No client component has a runtime import from @/server/* (type-only
//      imports are fine — they vanish at compile time). A runtime import
//      drags server code toward the browser bundle; historically this
//      class of mistake has ranged from a build break (pg's net/tls) to
//      class names rendering as serialized function source.
//
// No dependencies, no AST — plain text checks, same spirit as
// check-ssh-quoting.py: cheap, deterministic, loud.

import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = join(ROOT, "src");

// Routes that answer without a session on purpose. Everything here is
// either the auth machinery itself or public reference data.
const PUBLIC_API_ROUTES = new Set([
  "app/api/auth/[...all]/route.ts", // Better-Auth's own endpoints
  "app/api/admin/auth/login/route.ts", // dashboard credential handling —
  "app/api/admin/auth/logout/route.ts", // its own lockout budget applies
  "app/api/admin/auth/setup/route.ts",
  "app/api/admin/auth/setup/confirm/route.ts",
  "app/api/taxonomy/route.ts", // public category/topic list
  "app/api/geo/countries/route.ts", // public ISO country list
  "app/api/geo/regions/route.ts", // public ISO region list
  // Liveness, polled from outside the VPS on a schedule. A session check
  // would defeat the point: the caller is a workflow, not a browser, and
  // the answer must survive the app being too broken to issue sessions.
  "app/api/health/route.ts",
  "app/api/verification/categories/route.ts", // public category roster
  // The twelve written policies, which are public pages: a reader can open
  // the Terms before they have an account, and this serves the same text a
  // crawler already gets from /terms.
  "app/api/v1/policies/[key]/route.ts",
  // Paddle calling us, not a browser — gated by the HMAC signature over
  // the raw body (verifyPaddleSignature), not by a session.
  "app/api/webhooks/paddle/route.ts",
]);

const AUTH_MARKERS = [
  "auth.api.getSession",
  "requireAdminSession",
  "requireStaffSession",
  // The verified-writer gate (server/writer-gate.ts) reads the session
  // itself; a route that calls it has checked one.
  "requireWriterSession",
];

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

const failures = [];

for (const path of walk(join(SRC, "app"))) {
  const rel = relative(SRC, path);
  const isPage = /(^|\/)(page|layout)\.tsx$/.test(rel);
  const isApiRoute = rel.startsWith("app/api/") && rel.endsWith("/route.ts");
  if (!isPage && !isApiRoute) continue;
  const text = readFileSync(path, "utf8");

  if (isPage && /^\s*["']use client["']/m.test(text)) {
    failures.push(
      `${rel}: a page/layout is a client component — fetch on the server and push "use client" down to the leaf that needs it`,
    );
  }

  if (isApiRoute && !PUBLIC_API_ROUTES.has(rel)) {
    if (!AUTH_MARKERS.some((marker) => text.includes(marker))) {
      failures.push(
        `${rel}: no session check found — add one, or (if this route is MEANT to be public) add it to PUBLIC_API_ROUTES in scripts/check-architecture.mjs with a reason`,
      );
    }
  }
}

// Rule 4: every icon shares one 24x24 grid.
//
// An icon drawn at its own natural size (14x14, 24x18, ...) fills whatever
// CSS box it is given, so it renders larger and — if stroked — bolder than
// every icon beside it, while the class name says they match. Four icons
// were like this and it was visible in the account menu. The grid is not a
// style preference; it is the only thing that makes `size-5` mean one size.
{
  const iconsFile = join(SRC, "components/ui/icons.tsx");
  const text = readFileSync(iconsFile, "utf8");
  // Both spellings: the JSX attribute on an icon that declares its own
  // <svg>, and the `viewBox:` property in the shared base() defaults. The
  // first version of this check only knew the attribute form, so a change
  // to base() — the one that would affect EVERY icon at once — slipped
  // straight through it.
  const offGrid = [...text.matchAll(/viewBox(?:="|: ")([^"]*)"/g)]
    .map((match) => match[1])
    .filter((viewBox) => viewBox !== "0 0 24 24");
  if (offGrid.length > 0) {
    failures.push(
      `src/components/ui/icons.tsx: ${offGrid.length} icon(s) not on the 24x24 grid ` +
        `(${[...new Set(offGrid)].join(", ")}). Place the artwork with a ` +
        `<g transform="translate(x y) scale(s)"> inside viewBox="0 0 24 24" instead of ` +
        `changing the viewBox — see the note above EnvelopeIcon.`,
    );
  }
}

// Rule 5: navigation icons come from the shared set, never inline.
//
// The mobile Home tab was an inline <svg> at viewBox 0 0 19 20 sitting in a
// row with four icons from icons.tsx. It filled its box and painted 22px
// where its neighbours paint 15-17 — the exact fault rule 4 exists to
// prevent, hiding one file outside rule 4's reach. Anything a person taps to
// navigate belongs in the set, where the grid is enforced.
for (const path of walk(join(SRC, "components/navigation"))) {
  if (!/\.tsx$/.test(path)) continue;
  const text = readFileSync(path, "utf8");
  if (/<svg[\s>]/.test(text)) {
    failures.push(
      `${relative(SRC, path)}: defines an inline <svg>. Navigation icons must come from ` +
        `components/ui/icons.tsx so the 24x24 grid check applies to them.`,
    );
  }
}

// Rule 3: runtime @/server imports inside client modules, anywhere in src.
for (const path of walk(SRC)) {
  if (!/\.(ts|tsx)$/.test(path) || path.includes("/server/")) continue;
  const text = readFileSync(path, "utf8");
  if (!/^\s*["']use client["']/m.test(text.slice(0, 600))) continue;
  for (const line of text.split("\n")) {
    if (/^import\s+(?!type\b)[^;]*from\s+["']@\/server\//.test(line)) {
      failures.push(
        `${relative(SRC, path)}: client component has a runtime import from @/server — use "import type", or move the shared piece to lib/`,
      );
    }
  }
}

// A stale allowlist is its own failure: a route that was deleted or later
// gained a session check should leave the list, or the list rots into
// something nobody trusts.
for (const rel of PUBLIC_API_ROUTES) {
  let text;
  try {
    text = readFileSync(join(SRC, rel), "utf8");
  } catch {
    failures.push(`PUBLIC_API_ROUTES lists ${rel}, which no longer exists`);
    continue;
  }
  if (AUTH_MARKERS.some((marker) => text.includes(marker))) {
    failures.push(
      `PUBLIC_API_ROUTES lists ${rel}, but it now checks a session — remove it from the list`,
    );
  }
}

if (failures.length > 0) {
  console.error("architecture check failed:\n");
  for (const failure of failures) console.error(`  ${failure}`);
  console.error(`\n${failures.length} problem(s).`);
  process.exit(1);
}
console.log("architecture check passed: no client pages/layouts, every API route accounted for, no runtime @/server imports in client components");
