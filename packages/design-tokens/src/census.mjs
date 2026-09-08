/**
 * Counts every hand-written value in the web app's markup.
 *
 * This exists because globals.css is only half the design system. It holds 65
 * custom properties; the components hold hundreds of one-off Tailwind
 * arbitrary values — `text-[13px]`, `rounded-[10px]`, `bg-accent/10` — that no
 * token describes. A native app has to render those numbers too, and the only
 * safe way to carry them across is to READ them, not retype them.
 *
 * It deliberately does NOT judge them. No rounding, no snapping to a scale, no
 * "this should be 12 or 14". The founder's rule is that the current UI is the
 * source of truth; this file's job is to record it exactly, so the same number
 * reaches Kotlin and Swift.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SOURCE_EXTENSIONS = new Set([".tsx", ".ts", ".jsx", ".js", ".mjs", ".css"]);
const SKIP_DIRECTORIES = new Set(["node_modules", ".next", "dist", "build", ".git", "generated"]);

export function listSourceFiles(root) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      if (SKIP_DIRECTORIES.has(entry)) continue;
      const full = join(dir, entry);
      const stats = statSync(full);
      if (stats.isDirectory()) {
        walk(full);
        continue;
      }
      const dot = entry.lastIndexOf(".");
      if (dot !== -1 && SOURCE_EXTENSIONS.has(entry.slice(dot))) files.push(full);
    }
  };
  walk(root);
  return files.sort();
}

/**
 * `md:`, `hover:`, `data-[state=open]:` and friends are variants, not values.
 * The bracket-carrying ones (`data-[…]`, `min-[…]`, `has-[…]`, `supports-[…]`)
 * look exactly like an arbitrary value until you notice the colon after the
 * closing bracket — which is the test used below rather than a list of names,
 * because the list changes with every Tailwind release and a missed name would
 * quietly inflate every count in this report.
 */
const ARBITRARY = /(?<![\w#\-.])(-?[a-z][a-zA-Z0-9-]*)-\[([^\]\s]*)\]/g;
const ARBITRARY_PROPERTY = /(?<![\w#\-.])\[([a-z-]+):([^\]\s]*)\]/g;
const TOKEN_ALPHA = /(?<![\w#\-.])(bg|text|border|from|via|to|ring|shadow|outline|divide|decoration|fill|stroke|caret|placeholder)-([a-z][a-zA-Z0-9-]*)\/(\[[^\]\s]*\]|\d{1,3})/g;

const LENGTH = /^-?(\d+(\.\d+)?|\.\d+)(px|rem|em|%|vh|vw|svh|dvh|ch|pt)$/;
const NUMBER = /^-?(\d+(\.\d+)?|\.\d+)$/;
const COLOUR = /^(#[0-9a-fA-F]{3,8}|rgb|rgba|hsl|hsla|oklch|color-mix)/;

const AXIS_BY_UTILITY = new Map(Object.entries({
  leading: "line-height",
  tracking: "letter-spacing",
  "font": "font-weight-or-family",
  z: "z-index",
  opacity: "opacity",
  duration: "duration",
  delay: "duration",
  ease: "easing",
  animate: "animation",
  aspect: "aspect-ratio",
  columns: "columns",
  order: "order",
  "grid-cols": "grid",
  "grid-rows": "grid",
  "col-span": "grid",
  "row-span": "grid",
  flex: "flex",
  basis: "size",
  grow: "flex",
  shrink: "flex",
  w: "size",
  h: "size",
  size: "size",
  "min-w": "size",
  "max-w": "size",
  "min-h": "size",
  "max-h": "size",
  p: "spacing", px: "spacing", py: "spacing", pt: "spacing", pr: "spacing", pb: "spacing", pl: "spacing", ps: "spacing", pe: "spacing",
  m: "spacing", mx: "spacing", my: "spacing", mt: "spacing", mr: "spacing", mb: "spacing", ml: "spacing", ms: "spacing", me: "spacing",
  gap: "spacing", "gap-x": "spacing", "gap-y": "spacing",
  "space-x": "spacing", "space-y": "spacing",
  inset: "position", "inset-x": "position", "inset-y": "position",
  top: "position", right: "position", bottom: "position", left: "position", start: "position", end: "position",
  translate: "transform", "translate-x": "transform", "translate-y": "transform",
  scale: "transform", rotate: "transform", skew: "transform", origin: "transform", perspective: "transform",
  blur: "filter", brightness: "filter", contrast: "filter", saturate: "filter", "backdrop-blur": "filter",
  bg: "colour", border: "colour", ring: "colour", fill: "colour", stroke: "colour",
  from: "colour", via: "colour", to: "colour", outline: "colour", decoration: "colour",
  caret: "colour", placeholder: "colour", divide: "colour", accent: "colour",
  shadow: "shadow",
  rounded: "radius",
  "rounded-t": "radius", "rounded-r": "radius", "rounded-b": "radius", "rounded-l": "radius",
  "rounded-tl": "radius", "rounded-tr": "radius", "rounded-br": "radius", "rounded-bl": "radius",
  "rounded-ss": "radius", "rounded-se": "radius", "rounded-ee": "radius", "rounded-es": "radius",
}));

function axisFor(utility, value) {
  // `text-[13px]` is a font size; `text-[#fff]` is a colour. Same utility,
  // different axis — decided by the value, which is the only thing that knows.
  if (utility === "text") {
    if (COLOUR.test(value) || value.startsWith("var(--color")) return "colour";
    return "font-size";
  }
  if (utility === "border" || utility === "border-t" || utility === "border-b" || utility === "border-l" || utility === "border-r" || utility === "border-x" || utility === "border-y") {
    return COLOUR.test(value) || value.startsWith("var(--color") ? "colour" : "border-width";
  }
  if (utility === "shadow") return COLOUR.test(value) ? "colour" : "shadow";
  return AXIS_BY_UTILITY.get(utility) || "other";
}

function kindFor(value) {
  if (COLOUR.test(value)) return "colour";
  if (LENGTH.test(value)) return "length";
  if (NUMBER.test(value)) return "number";
  if (value.startsWith("var(")) return "token-reference";
  if (value.startsWith("calc(") || value.startsWith("min(") || value.startsWith("max(") || value.startsWith("clamp(")) return "expression";
  return "other";
}

export function runCensus(roots, repoRoot) {
  /** @type {Map<string, {utility:string, value:string, axis:string, kind:string, count:number, sites:{file:string,line:number}[]}>} */
  const values = new Map();
  const alphas = new Map();
  const arbitraryProperties = new Map();
  let filesScanned = 0;

  // Files, not file-and-line.
  //
  // A line number is provenance that lies: adding one line above a class moves
  // it, so the census churned on edits that changed no design value at all and
  // failed the drift check for them. A check that cries wolf is one people
  // learn to run past. The file is the part that answers "which component uses
  // this size", and it survives an edit.
  const record = (map, key, entry, file) => {
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (!existing.files.includes(file) && existing.files.length < 12) existing.files.push(file);
      return;
    }
    map.set(key, { ...entry, count: 1, files: [file] });
  };

  for (const root of roots) {
    for (const file of listSourceFiles(root)) {
      const text = readFileSync(file, "utf8");
      const shortPath = relative(repoRoot, file);
      filesScanned += 1;

      for (const match of text.matchAll(ARBITRARY)) {
        const [full, utility, value] = match;
        const after = text[match.index + full.length];
        if (after === ":") continue; // a variant: data-[state=open]:, min-[900px]:
        const axis = axisFor(utility, value);
        record(values, `${utility}|${value}`, { utility, value, axis, kind: kindFor(value) }, shortPath);
      }

      for (const match of text.matchAll(ARBITRARY_PROPERTY)) {
        const [full, property, value] = match;
        const after = text[match.index + full.length];
        if (after === ":") continue;
        record(arbitraryProperties, `${property}|${value}`, { property, value, kind: kindFor(value) }, shortPath);
      }

      for (const match of text.matchAll(TOKEN_ALPHA)) {
        const [, utility, token, alpha] = match;
        record(alphas, `${utility}|${token}|${alpha}`, { utility, token, alpha }, shortPath);
      }
    }
  }

  const byAxis = new Map();
  for (const entry of values.values()) {
    const bucket = byAxis.get(entry.axis) || { axis: entry.axis, distinct: 0, occurrences: 0, values: [] };
    bucket.distinct += 1;
    bucket.occurrences += entry.count;
    bucket.values.push(entry);
    byAxis.set(entry.axis, bucket);
  }
  for (const bucket of byAxis.values()) {
    bucket.values.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  }

  const sortByCount = (a, b) => b.count - a.count;

  return {
    // Reported by the CLI, not written into the artefact: it moves whenever any
    // source file is added, including one that contains no styling at all.
    filesScanned,
    totals: {
      distinctArbitraryValues: values.size,
      arbitraryOccurrences: [...values.values()].reduce((n, v) => n + v.count, 0),
      distinctAlphaPairs: alphas.size,
      alphaOccurrences: [...alphas.values()].reduce((n, v) => n + v.count, 0),
      distinctArbitraryProperties: arbitraryProperties.size,
      arbitraryPropertyOccurrences: [...arbitraryProperties.values()].reduce((n, v) => n + v.count, 0),
    },
    axes: [...byAxis.values()].sort((a, b) => b.occurrences - a.occurrences),
    alphaPairs: [...alphas.values()].sort(sortByCount),
    arbitraryProperties: [...arbitraryProperties.values()].sort(sortByCount),
  };
}
