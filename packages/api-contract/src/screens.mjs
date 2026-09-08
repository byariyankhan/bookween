/**
 * Reads every page in the web app and reports how it gets its data.
 *
 * This is the evidence behind the sentence "most screens have no JSON
 * endpoint". A server component that queries Postgres directly through
 * @/server/* produces HTML and nothing else — there is no response a phone can
 * parse, however complete the API looks from a route listing. Counting that
 * honestly, per screen, is what turns "we need some endpoints" into a list.
 *
 * Facts only. Whether a screen belongs in v1 is a product judgement and is
 * recorded in contract/screens.json by a person, not inferred here.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      yield* walk(full);
      continue;
    }
    yield full;
  }
}

/**
 * `src/app/(public)/article/[slug]/page.tsx` -> `/article/[slug]`.
 * Route groups in parentheses are organisation, not URL.
 */
function routeFor(appRoot, file) {
  const parts = relative(appRoot, file).split(sep);
  parts.pop();
  const segments = parts.filter((part) => !(part.startsWith("(") && part.endsWith(")")));
  return `/${segments.join("/")}` || "/";
}

/**
 * Follows a page's imports through the app's own modules, so a page that reads
 * the database two components deep is still counted as reading the database.
 * Depth is capped: the point is to classify the screen, not to build a full
 * module graph, and the classification stops changing well before the cap.
 */
function collectReach(entryFile, srcRoot, maxDepth = 4) {
  const seen = new Set();
  const serverModules = new Set();
  const endpoints = new Set();
  let clientComponents = 0;

  const resolve = (specifier, fromFile) => {
    let base;
    if (specifier.startsWith("@/")) base = join(srcRoot, specifier.slice(2));
    else if (specifier.startsWith(".")) base = join(fromFile, "..", specifier);
    else return null;
    for (const suffix of [".tsx", ".ts", "/index.tsx", "/index.ts"]) {
      const candidate = `${base}${suffix}`;
      try {
        if (statSync(candidate).isFile()) return candidate;
      } catch {
        /* not this one */
      }
    }
    return null;
  };

  const visit = (file, depth) => {
    if (depth > maxDepth || seen.has(file)) return;
    seen.add(file);

    let source;
    try {
      source = readFileSync(file, "utf8");
    } catch {
      return;
    }

    if (/^\s*["']use client["']/m.test(source)) clientComponents += 1;

    for (const match of source.matchAll(/from\s+"(@\/server\/[^"]+)"/g)) {
      // A type-only import compiles away and reaches no database.
      const line = source.slice(source.lastIndexOf("\n", match.index) + 1, match.index);
      if (/import\s+type\b/.test(line)) continue;
      serverModules.add(match[1]);
    }

    for (const match of source.matchAll(/["'`](\/api\/[^"'`\s?]*)/g)) endpoints.add(match[1]);
    for (const match of source.matchAll(/fetch\(\s*`(\/api\/[^`?]*)/g)) endpoints.add(match[1]);

    for (const match of source.matchAll(/from\s+"([^"]+)"/g)) {
      const target = resolve(match[1], file);
      if (target) visit(target, depth + 1);
    }
  };

  visit(entryFile, 0);
  return { serverModules: [...serverModules].sort(), endpoints: [...endpoints].sort(), clientComponents, modulesRead: seen.size };
}

export function extractScreens(webRoot) {
  const srcRoot = join(webRoot, "src");
  const appRoot = join(srcRoot, "app");
  const repoRoot = join(webRoot, "..", "..");
  const screens = [];

  for (const file of walk(appRoot)) {
    if (!/[/\\]page\.tsx$/.test(file)) continue;
    const route = routeFor(appRoot, file);
    const source = readFileSync(file, "utf8");
    const reach = collectReach(file, srcRoot);

    const readsDatabase = reach.serverModules.length > 0;
    const callsApi = reach.endpoints.length > 0;

    screens.push({
      route,
      file: relative(repoRoot, file).split(sep).join("/"),
      area: route.startsWith("/admin") ? "dashboard" : "site",
      isDynamic: /export\s+const\s+dynamic\s*=\s*"force-dynamic"/.test(source),
      dataSource:
        readsDatabase && callsApi ? "mixed"
        : readsDatabase ? "server-component-direct-db"
        : callsApi ? "json-api"
        : "static",
      serverModules: reach.serverModules,
      endpoints: reach.endpoints,
      clientComponents: reach.clientComponents,
      modulesRead: reach.modulesRead,
    });
  }

  screens.sort((a, b) => a.route.localeCompare(b.route));

  const site = screens.filter((s) => s.area === "site");
  const count = (predicate) => site.filter(predicate).length;

  return {
    screens,
    totals: {
      pages: screens.length,
      site: site.length,
      dashboard: screens.length - site.length,
      siteByDataSource: {
        "server-component-direct-db": count((s) => s.dataSource === "server-component-direct-db"),
        mixed: count((s) => s.dataSource === "mixed"),
        "json-api": count((s) => s.dataSource === "json-api"),
        static: count((s) => s.dataSource === "static"),
      },
      siteReachingTheDatabaseDirectly: count((s) => s.serverModules.length > 0),
    },
  };
}
