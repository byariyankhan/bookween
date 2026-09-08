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
import { lintGenerated } from "../src/lint.mjs";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(packageRoot, "..", "..");
const outputDir = join(packageRoot, "generated");

const check = process.argv.includes("--check");

const model = await buildModel({ repoRoot });
const kotlin = emitKotlin(model);
const swift = emitSwift(model);

const { utilities, scanVolume, ...withCensus } = model;
// The scan-volume counts are provenance for a human, not part of the design
// system. Keeping them in the artefact made an unrelated new file fail the
// drift check.
const { filesScanned, ...census } = withCensus.census;
const tokens = { ...withCensus, census };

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

// There is no Kotlin or Swift toolchain here, so these files cannot be
// compiled before they are committed — and a generated file that does not
// compile is discovered by the first Android developer to open the project,
// which is a poor introduction to a package whose whole claim is that it can be
// trusted. This is not a compiler; it catches what a GENERATOR gets wrong.
// It has already earned its place: percentages have no pixel value, so
// `${e.px}.dp` wrote `val pct54 = null.dp` thirteen times, and `rounded-none`
// compiles to a unitless zero that did the same once more.
const lint = lintGenerated({ kotlin: kotlin.text, swift: swift.text });
if (lint.problems.length) {
  console.error(`\nthe generated files are not structurally sound (${lint.problems.length}):`);
  for (const problem of lint.problems) console.error(`  - ${problem}`);
  console.error("\nThis is a bug in the generator, not in the web app. Fix the emitter.");
  process.exit(1);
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
    `\nscanned ${filesScanned} source files and ${scanVolume.candidatesScanned} class candidates.\n` +
    `${lint.kotlinDeclarations} Kotlin and ${lint.swiftDeclarations} Swift declarations, structurally sound.\n` +
    `${model.customProperties.length} custom properties, ` +
    `${Object.values(model.usedScales).reduce((n, v) => n + v.length, 0)} distinct values across ${Object.keys(model.usedScales).length} axes, ` +
    `${model.generatedFrom.utilitiesCompiled} utilities.`,
  );
}
