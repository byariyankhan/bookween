#!/usr/bin/env node
/**
 * Keeps the API contract honest about the API.
 *
 *   node packages/api-contract/bin/inventory.mjs           # refresh generated/routes.json
 *   node packages/api-contract/bin/inventory.mjs --check   # fail if it drifted
 *
 * Two things are checked, and the second is the one that matters:
 *
 *   1. generated/routes.json still matches the route files on disk.
 *   2. every operation the app serves has an entry in contract/operations.json,
 *      and every entry describes an operation that still exists.
 *
 * Rule 2 costs something: adding an endpoint now means writing down what it
 * returns, in the same commit. That is deliberate, and it is the same bargain
 * PUBLIC_API_ROUTES already strikes in scripts/check-architecture.mjs — there,
 * exposing a route without a session becomes a visible decision rather than an
 * omission. Here, an endpoint that two native apps will be built against
 * becomes a written contract rather than something a developer reconstructs by
 * reading a handler on the other side of a release cycle.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { extractRoutes, listOperations } from "../src/extract.mjs";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(packageRoot, "..", "..");
const webRoot = join(repoRoot, "apps", "web");

const check = process.argv.includes("--check");

const extracted = extractRoutes(webRoot);
const routesJson = `${JSON.stringify(
  {
    note: "Generated from the route files. Facts only — paths, methods, auth gates, status codes. Shapes live in contract/operations.json, which a person writes after reading the handler.",
    generatedFrom: { app: "apps/web/src/app/api", routeFiles: extracted.totals.files },
    totals: extracted.totals,
    routes: extracted.routes,
  },
  null,
  2,
)}\n`;

const routesPath = join(packageRoot, "generated", "routes.json");
mkdirSync(dirname(routesPath), { recursive: true });

const problems = [];

const currentRoutes = existsSync(routesPath) ? readFileSync(routesPath, "utf8") : null;
if (currentRoutes !== routesJson) {
  if (check) {
    problems.push("packages/api-contract/generated/routes.json is stale — the API changed and the inventory was not refreshed.");
  } else {
    writeFileSync(routesPath, routesJson);
    console.log(`${currentRoutes === null ? "created" : "updated"}: packages/api-contract/generated/routes.json`);
  }
}

const operationsPath = join(packageRoot, "contract", "operations.json");
const served = new Set(listOperations(extracted.routes));

if (existsSync(operationsPath)) {
  const contract = JSON.parse(readFileSync(operationsPath, "utf8"));
  const documented = new Set(Object.keys(contract.operations ?? {}));

  const undocumented = [...served].filter((key) => !documented.has(key)).sort();
  const orphaned = [...documented].filter((key) => !served.has(key)).sort();

  for (const key of undocumented) {
    problems.push(
      `${key} is served but has no entry in packages/api-contract/contract/operations.json.\n` +
      "    Add one describing what it takes and returns, and whether a native client can call it.",
    );
  }
  for (const key of orphaned) {
    problems.push(
      `${key} is documented in contract/operations.json but no route serves it any more.\n` +
      "    Remove the entry, or restore the route.",
    );
  }

  if (!check && !undocumented.length && !orphaned.length) {
    console.log(`contract covers all ${served.size} operations`);
  }
} else if (check) {
  problems.push("packages/api-contract/contract/operations.json is missing.");
}

if (check) {
  if (problems.length) {
    console.error(`\nAPI contract is out of step with the API:\n`);
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error("\nRefresh the inventory with: node packages/api-contract/bin/inventory.mjs\n");
    process.exit(1);
  }
  console.log(`API contract is in sync: ${extracted.totals.files} route files, ${served.size} operations`);
} else {
  console.log(
    `${extracted.totals.files} route files, ${extracted.totals.operations} operations ` +
    `(${Object.entries(extracted.totals.byAuth).map(([k, v]) => `${v} ${k}`).join(", ")})`,
  );
}
