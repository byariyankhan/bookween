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
import { extractScreens } from "../src/screens.mjs";
import { verifyContract } from "../src/verify.mjs";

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

// The screens report is the evidence behind "most screens have no JSON
// endpoint". A server component that reads Postgres directly produces HTML and
// nothing a phone can parse, however complete the route listing looks.
const screensExtracted = extractScreens(webRoot);
const screensJson = `${JSON.stringify(
  {
    note: "Generated. How each page gets its data, by following its imports. Facts only — whether a screen belongs in v1 is a product judgement and is not recorded here.",
    totals: screensExtracted.totals,
    screens: screensExtracted.screens,
  },
  null,
  2,
)}\n`;

const screensPath = join(packageRoot, "generated", "screens.json");
const currentScreens = existsSync(screensPath) ? readFileSync(screensPath, "utf8") : null;
if (currentScreens !== screensJson) {
  if (check) {
    problems.push("packages/api-contract/generated/screens.json is stale — a page changed how it reads its data.");
  } else {
    writeFileSync(screensPath, screensJson);
    console.log(`${currentScreens === null ? "created" : "updated"}: packages/api-contract/generated/screens.json`);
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

  // Covering every operation is not the same as describing them truthfully.
  // The shapes were written by people reading handlers, and people reading
  // handlers invent fields — a field that exists only in this document is a
  // permanent blank space in two apps, and nothing else in the build would
  // notice. So every name the contract claims must appear somewhere the
  // handler can actually reach.
  const verified = verifyContract({ repoRoot, contract });
  for (const finding of verified.findings) {
    problems.push(
      `${finding.operation} claims ${finding.kind.replace(/-/g, " ")} "${finding.detail}", ` +
      "which appears nowhere the handler can reach.\n" +
      "    Either the name is wrong, or it is assembled deeper than this check follows —\n" +
      "    in which case add it to \"unverifiableNames\" in operations.json with a reason.",
    );
  }
  if (!check && !verified.findings.length) {
    console.log(
      `every name checks out: ${verified.fieldsChecked} fields, query params, body fields ` +
      `and status codes across ${verified.operationsChecked} operations`,
    );
  }
} else if (check) {
  problems.push("packages/api-contract/contract/operations.json is missing.");
}

// The live channel is a contract too, and a looser one: a shipped app that meets
// an event type it has never heard of has no way to ask what it means. So the
// event names in the server module and in the SSE route must all be written
// down here, and nothing may be written down that the server cannot send.
const realtimePath = join(packageRoot, "contract", "realtime.json");
if (existsSync(realtimePath)) {
  const realtime = JSON.parse(readFileSync(realtimePath, "utf8"));
  const documented = new Set(Object.keys(realtime.events ?? {}));

  const sources = [
    join(webRoot, "src", "server", "message-events.ts"),
    join(webRoot, "src", "app", "api", "messages", "[conversationId]", "stream", "route.ts"),
  ];
  const emitted = new Set();
  for (const source of sources) {
    if (!existsSync(source)) {
      problems.push(`${source} no longer exists — the realtime contract points at a file that is gone.`);
      continue;
    }
    for (const match of readFileSync(source, "utf8").matchAll(/type:\s*"([a-z-]+)"/g)) emitted.add(match[1]);
  }

  for (const name of [...emitted].filter((n) => !documented.has(n)).sort()) {
    problems.push(`the stream can send a "${name}" event, but contract/realtime.json does not describe it.`);
  }
  for (const name of [...documented].filter((n) => !emitted.has(n)).sort()) {
    problems.push(`contract/realtime.json describes a "${name}" event that the server no longer sends.`);
  }
} else if (check) {
  problems.push("packages/api-contract/contract/realtime.json is missing.");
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
  console.log(
    `${screensExtracted.totals.site} site pages, ${screensExtracted.totals.dashboard} dashboard pages; ` +
    `${screensExtracted.totals.siteReachingTheDatabaseDirectly} site pages read the database directly rather than through JSON`,
  );
}
