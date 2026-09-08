#!/usr/bin/env node
/**
 * Reads the web app and writes the same values out for Kotlin and Swift.
 *
 *   node packages/design-tokens/bin/generate.mjs            # write
 *   node packages/design-tokens/bin/generate.mjs --check    # fail if stale
 *
 * The --check mode is the point of the whole package. Generated files that are
 * merely generated go stale the first time someone edits the CSS and forgets;
 * generated files a build refuses to accept when stale cannot. Without it this
 * is a nicer way to write the same hand-copied constants that already drifted
 * once in this repository.
 */

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildModel } from "../src/model.mjs";
import { emitKotlin } from "../src/emit/kotlin.mjs";
import { emitSwift } from "../src/emit/swift.mjs";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(packageRoot, "..", "..");
const outputDir = join(packageRoot, "generated");

const check = process.argv.includes("--check");

const model = await buildModel({ repoRoot });
const kotlin = emitKotlin(model);
const swift = emitSwift(model);

const { utilities, ...tokens } = model;

const files = new Map([
  ["tokens.json", `${JSON.stringify(tokens, null, 2)}\n`],
  ["utility-map.json", `${JSON.stringify({
    note: "Every class the app compiles, with its declarations resolved to literals. Look a web class up here when porting a screen.",
    generatedFrom: model.generatedFrom,
    utilities,
  }, null, 2)}\n`],
  ["BookweenTokens.kt", kotlin.text],
  ["BookweenTokens.swift", swift.text],
]);

mkdirSync(outputDir, { recursive: true });

let stale = 0;
for (const [name, contents] of files) {
  const path = join(outputDir, name);
  const current = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (current === contents) continue;
  if (check) {
    stale += 1;
    console.error(`stale: packages/design-tokens/generated/${name}`);
    continue;
  }
  writeFileSync(path, contents);
  console.log(`${current === null ? "created" : "updated"}: packages/design-tokens/generated/${name}`);
}

const unparsed = [...kotlin.unparsed, ...swift.unparsed];
if (unparsed.length) {
  console.warn(`\n${unparsed.length} colour value(s) could not be reduced to channels and are left as comments:`);
  for (const property of unparsed) console.warn(`  ${property.name} = ${property.css}`);
}

if (check) {
  if (stale) {
    console.error(
      `\n${stale} generated file(s) no longer match the web app.\n` +
      "Run `node packages/design-tokens/bin/generate.mjs` and commit the result.\n" +
      "This means a design value changed on the web and the apps have not been told.",
    );
    process.exit(1);
  }
  console.log("design tokens are in sync with the web app");
} else {
  console.log(
    `\n${model.customProperties.length} custom properties, ` +
    `${Object.values(model.usedScales).reduce((n, v) => n + v.length, 0)} distinct values across ${Object.keys(model.usedScales).length} axes, ` +
    `${model.generatedFrom.utilitiesCompiled} utilities.`,
  );
}
