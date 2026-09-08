/**
 * Compiles the web app's stylesheet exactly the way the build does, and hands
 * back the CSS that ships.
 *
 * Reading globals.css alone is not enough and getting that wrong would be
 * invisible. Two examples from this very file:
 *
 *   - Tailwind's own default theme sets `--radius-xl: 0.75rem` (12px).
 *     Bookween's `@theme inline` block sets it to 20px. A Kotlin file written
 *     from Tailwind's documentation would round every sheet and large modal
 *     corner to 12dp and nobody would notice for months.
 *   - `text-sm` carries a line-height too (`calc(1.25 / 0.875)`), which no
 *     amount of reading the class name tells you.
 *
 * So this asks Tailwind itself. The candidate list comes from Tailwind's own
 * scanner (oxide), which is the same code the production build uses, so the
 * utility set here IS the utility set that ships — not an approximation of it.
 *
 * Nothing is installed for this. `tailwindcss` and `@tailwindcss/oxide` are
 * already in the web app's dependency tree; they are resolved from there so
 * the token package adds no dependency and the lockfile does not move.
 */

import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export function resolveToolchain(webRoot) {
  const fromWeb = createRequire(join(webRoot, "package.json"));

  const tailwindEntry = fromWeb.resolve("tailwindcss");
  const tailwindDir = dirname(dirname(tailwindEntry)); // dist/lib.js -> package root

  // oxide is not a direct dependency of the web app — it arrives under
  // @tailwindcss/postcss. Resolving it from there rather than from the web
  // app is the difference between working and a confusing MODULE_NOT_FOUND.
  const postcssEntry = fromWeb.resolve("@tailwindcss/postcss");
  const fromPostcss = createRequire(postcssEntry);
  const oxide = fromPostcss("@tailwindcss/oxide");

  const version = JSON.parse(readFileSync(join(tailwindDir, "package.json"), "utf8")).version;

  return { tailwindDir, tailwindEntry, oxide, version };
}

/**
 * Every class candidate in the app's source, found by Tailwind's own scanner.
 * It returns plenty of things that are not classes at all (`!bucket`,
 * `useState`) — the compiler discards those, and over-supplying is harmless.
 * Under-supplying would not be: a class this misses is a value the apps never
 * learn about.
 */
export function scanCandidates(oxide, sourceRoot) {
  const scanner = new oxide.Scanner({
    sources: [{ base: sourceRoot, pattern: "**/*", negated: false }],
  });
  return scanner.scan();
}

export async function compileStylesheet({ tailwindDir, tailwindEntry }, entryCssPath, candidates) {
  const { compile } = await import(tailwindEntry.startsWith("file:") ? tailwindEntry : `file://${tailwindEntry.replace(/\.js$/, ".mjs")}`);

  const builtIn = new Map([
    ["tailwindcss", join(tailwindDir, "index.css")],
    ["tailwindcss/theme.css", join(tailwindDir, "theme.css")],
    ["tailwindcss/preflight.css", join(tailwindDir, "preflight.css")],
    ["tailwindcss/utilities.css", join(tailwindDir, "utilities.css")],
    ["tailwindcss/index.css", join(tailwindDir, "index.css")],
  ]);

  const entryCss = readFileSync(entryCssPath, "utf8");
  const base = dirname(entryCssPath);

  const compiler = await compile(entryCss, {
    base,
    loadStylesheet: async (id, basedir) => {
      const file = builtIn.get(id) ?? resolve(basedir, id);
      return { path: file, base: dirname(file), content: readFileSync(file, "utf8") };
    },
    loadModule: async () => {
      throw new Error("This stylesheet loads a JS module; the token generator does not support that yet.");
    },
  });

  return compiler.build(candidates);
}
