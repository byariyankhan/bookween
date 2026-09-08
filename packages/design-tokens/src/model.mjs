/**
 * Assembles everything the two apps need to render this UI, into one object.
 *
 * The shape is deliberately flat and boring: lists of values with the file and
 * comment they came from. Anything clever here would be a design decision, and
 * design decisions are not this program's to make — the founder's rule is that
 * the current web UI IS the specification. This file records it; it does not
 * improve it, round it, or tidy it onto a scale.
 */

import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parseKeyframes, parseStylesheet } from "./css.mjs";
import { resolveToolchain, scanCandidates, compileStylesheet } from "./compile.mjs";
import { ROOT_FONT_SIZE_PX, buildTokenTable, reduce, resolveUtilities } from "./resolve.mjs";
import { runCensus } from "./census.mjs";

/** Which CSS property belongs on which axis, for grouping the used values. */
const AXIS_BY_PROPERTY = new Map(Object.entries({
  "font-size": "fontSize",
  "line-height": "lineHeight",
  "letter-spacing": "letterSpacing",
  "font-weight": "fontWeight",
  "border-radius": "radius",
  "border-top-left-radius": "radius",
  "border-top-right-radius": "radius",
  "border-bottom-right-radius": "radius",
  "border-bottom-left-radius": "radius",
  "border-width": "borderWidth",
  "border-top-width": "borderWidth",
  "border-right-width": "borderWidth",
  "border-bottom-width": "borderWidth",
  "border-left-width": "borderWidth",
  padding: "spacing",
  "padding-top": "spacing",
  "padding-right": "spacing",
  "padding-bottom": "spacing",
  "padding-left": "spacing",
  "padding-inline": "spacing",
  "padding-block": "spacing",
  margin: "spacing",
  "margin-top": "spacing",
  "margin-right": "spacing",
  "margin-bottom": "spacing",
  "margin-left": "spacing",
  "margin-inline": "spacing",
  "margin-block": "spacing",
  gap: "spacing",
  "column-gap": "spacing",
  "row-gap": "spacing",
  width: "size",
  height: "size",
  "min-width": "size",
  "min-height": "size",
  "max-width": "size",
  "max-height": "size",
  top: "position",
  right: "position",
  bottom: "position",
  left: "position",
  inset: "position",
  color: "colour",
  "background-color": "colour",
  "border-color": "colour",
  fill: "colour",
  stroke: "colour",
  "z-index": "zIndex",
  opacity: "opacity",
  "transition-duration": "duration",
  "animation-duration": "duration",
  "transition-timing-function": "easing",
  "box-shadow": "shadow",
  "--tw-shadow": "shadow",
}));

function record(map, key, entry, className) {
  const existing = map.get(key);
  if (existing) {
    if (existing.classes.length < 20) existing.classes.push(className);
    return;
  }
  map.set(key, { ...entry, classes: [className] });
}

/** Axes whose values are not numbers, so they are grouped by the literal text. */
const LITERAL_AXES = new Set(["colour", "easing", "shadow"]);

/**
 * A name derived from the value and nothing else.
 *
 * This is the whole discipline of the package in one function. A name like
 * `cardTitle` would be a judgement about what 13px is FOR, and the moment two
 * screens disagree about that, someone changes a number to fit a name. `sp13`
 * can only ever mean 13px, so a native screen that reads `sp13` is provably the
 * same size as the web class `text-[13px]` that produced it.
 */
export function nameForValue(axis, resolved) {
  const clean = (n) => String(n).replace("-", "neg").replace(".", "_");
  if (resolved.px !== null) return `${axisPrefix(axis)}${clean(resolved.px)}`;
  if (resolved.unit === "number") return `${axisPrefix(axis)}${clean(resolved.number)}`;
  if (resolved.unit === "em") return `em${clean(resolved.number)}`;
  if (resolved.unit === "%") return `pct${clean(resolved.number)}`;
  if (resolved.unit === "ms") return `ms${clean(resolved.number)}`;
  if (resolved.unit === "s") return `ms${clean(resolved.number * 1000)}`;
  return null;
}

/**
 * Two spellings of one value must produce one constant. `0.375rem` and `6px`
 * are the same six pixels; emitting `dp6` twice makes a Kotlin file that does
 * not compile, and picking one arbitrarily loses the other's class list.
 */
function canonicalKey(resolved) {
  // A bare `0` and `0px` are the same zero. Keyed apart they produce two
  // constants called dp0, and the generated Kotlin does not compile.
  if (resolved.number === 0 && (resolved.px === 0 || resolved.unit === "number")) return "px:0";
  if (resolved.px !== null) return `px:${resolved.px}`;
  if (resolved.unit === "number") return `n:${resolved.number}`;
  return `${resolved.unit}:${resolved.number ?? resolved.css}`;
}

function axisPrefix(axis) {
  switch (axis) {
    case "fontSize": return "sp";
    case "lineHeight": return "lh";
    case "letterSpacing": return "ls";
    case "fontWeight": return "w";
    case "opacity": return "o";
    case "zIndex": return "z";
    case "duration": return "ms";
    case "fraction": return "pct";
    default: return "dp";
  }
}

function collectUsedScales(utilities, dropped) {
  const axes = new Map();
  for (const utility of utilities) {
    for (const declaration of utility.declarations) {
      const axis = AXIS_BY_PROPERTY.get(declaration.property);
      if (!axis) continue;
      if (!declaration.exact || declaration.unit === "infinity") {
        // Anything the reducer could not turn into a value is REPORTED, never
        // skipped. A value that is missing from a token file is a value someone
        // reinvents on the other platform.
        record(dropped, `${axis}|${declaration.property}|${declaration.css}`, {
          axis,
          property: declaration.property,
          css: declaration.css,
          reason: declaration.unit === "infinity"
            ? "a shape, not a length — fully rounded (CircleShape / 50% corner)"
            : "still symbolic: it depends on something only the layout knows",
        }, utility.className);
        continue;
      }
      if (LITERAL_AXES.has(axis)) {
        // Tailwind composes box-shadow from five runtime slots, four of which
        // rest at `0 0 #0000`. The shadow that was actually asked for is the
        // one in --tw-shadow; the composed box-shadow line says nothing.
        if (axis === "shadow" && declaration.property === "box-shadow") continue;
        const bucket = axes.get(axis) || new Map();
        const entry = bucket.get(declaration.css) || { css: declaration.css, px: null, number: null, unit: axis, classes: [] };
        if (entry.classes.length < 40) entry.classes.push(utility.className);
        bucket.set(declaration.css, entry);
        axes.set(axis, bucket);
        continue;
      }
      // A percentage is a fraction of something the parent decides, so it has
      // no px value and cannot be a dp. Emitting `${e.px}.dp` for one produced
      // `val pct54 = null.dp` — thirteen lines of Kotlin that would not
      // compile, in a file whose whole claim is that it can be trusted. They
      // belong on their own axis, where both platforms have a real equivalent
      // (fillMaxWidth(0.54f) / .frame(maxWidth: .infinity) with a multiplier).
      // Opacity is the exception and stays where it is: there a percentage IS
      // the value, and collectUsedScales already divides it by 100.
      const targetAxis = declaration.unit === "%" && axis !== "opacity" ? "fraction" : axis;

      // `rounded-none` compiles to `border-radius: 0` — a UNITLESS zero, which
      // reduce() leaves with no px because it converts only px, rem and pt. On
      // a length axis that zero is zero pixels, and without saying so the
      // emitter wrote `val dp0 = null.dp`: one line of Kotlin that would not
      // compile, in a file whose whole claim is that it can be trusted.
      const LENGTH_AXES = new Set(["radius", "spacing", "size", "position", "borderWidth"]);
      const px =
        declaration.px === null && declaration.number === 0 && LENGTH_AXES.has(targetAxis)
          ? 0
          : declaration.px;

      const bucket = axes.get(targetAxis) || new Map();
      const key = canonicalKey({ ...declaration, px });
      const entry = bucket.get(key) || {
        css: declaration.css,
        spellings: new Set(),
        px,
        number: declaration.number,
        unit: declaration.unit,
        classes: [],
      };
      entry.spellings.add(declaration.css);
      if (entry.classes.length < 40) entry.classes.push(utility.className);
      bucket.set(key, entry);
      axes.set(targetAxis, bucket);
    }
  }

  const out = {};
  for (const [axis, bucket] of axes) {
    out[axis] = [...bucket.values()]
      .map((entry) => ({
        ...entry,
        spellings: entry.spellings ? [...entry.spellings].sort() : undefined,
        name: LITERAL_AXES.has(axis) ? entry.css : nameForValue(axis, entry),
      }))
      .filter((entry) => entry.name !== null)
      .sort((a, b) =>
        LITERAL_AXES.has(axis)
          ? String(a.css).localeCompare(String(b.css))
          : (a.px ?? a.number ?? 0) - (b.px ?? b.number ?? 0));
  }
  return out;
}

/**
 * Where Bookween's @theme block overrides a Tailwind default with a DIFFERENT
 * value. This list is the reason the generator exists at all: `rounded-xl` is
 * 20px here and 12px in Tailwind's documentation, so anyone porting a screen by
 * reading class names — rather than by reading this file — gets it wrong and
 * the corner is quietly 8px too tight on every sheet in the app.
 */
function collectThemeOverrides(appTable, tailwindDefaults) {
  const overrides = [];
  for (const [name, value] of appTable) {
    const original = tailwindDefaults.get(name);
    if (original === undefined) continue;
    // Tailwind's internal plumbing, not a design value: --default-font-family
    // is defined as --theme(--font-sans, initial), which is a directive rather
    // than a value and would show up as a difference on every project.
    if (name.startsWith("--default-")) continue;
    if (original.includes("--theme(")) continue;
    const appValue = reduce(value, appTable);
    const twValue = reduce(original, tailwindDefaults);
    if (appValue.css === twValue.css) continue;
    overrides.push({
      name,
      tailwindDefault: twValue.css,
      tailwindDefaultPx: twValue.px,
      bookween: appValue.css,
      bookweenPx: appValue.px,
    });
  }
  return overrides.sort((a, b) => a.name.localeCompare(b.name));
}

/** The four Google faces the app loads, read out of layout.tsx rather than retyped. */
function collectFonts(layoutSource) {
  const fonts = [];
  const importMatch = /import\s*\{([^}]+)\}\s*from\s*"next\/font\/google"/.exec(layoutSource);
  const families = importMatch ? importMatch[1].split(",").map((s) => s.trim()).filter(Boolean) : [];

  for (const family of families) {
    const call = new RegExp(`const\\s+(\\w+)\\s*=\\s*${family}\\(\\{([\\s\\S]*?)\\}\\);`).exec(layoutSource);
    if (!call) continue;
    const body = call[2];
    const read = (key) => {
      const m = new RegExp(`${key}\\s*:\\s*("([^"]*)"|\\[([^\\]]*)\\])`).exec(body);
      if (!m) return undefined;
      return m[2] !== undefined ? m[2] : m[3].split(",").map((s) => s.trim().replace(/"/g, "")).filter(Boolean);
    };
    fonts.push({
      googleFamily: family.replace(/_/g, " "),
      cssVariable: read("variable"),
      subsets: read("subsets") ?? [],
      weights: read("weight") ?? "variable (next/font requests the full variable range when no weight is given)",
      display: read("display") ?? "swap (next/font's default)",
      binding: call[1],
    });
  }
  return fonts;
}

export async function buildModel({ repoRoot }) {
  const webRoot = join(repoRoot, "apps", "web");
  const stylesheetPath = join(webRoot, "src", "app", "globals.css");
  const layoutPath = join(webRoot, "src", "app", "layout.tsx");

  const toolchain = resolveToolchain(webRoot);
  const candidates = scanCandidates(toolchain.oxide, join(webRoot, "src"));
  const compiled = await compileStylesheet(toolchain, stylesheetPath, candidates);

  const { table } = buildTokenTable(compiled);
  const utilities = resolveUtilities(compiled, table);

  const stylesheetSource = readFileSync(stylesheetPath, "utf8");
  const authored = parseStylesheet(stylesheetSource);

  const tailwindThemeSource = readFileSync(join(toolchain.tailwindDir, "theme.css"), "utf8");
  const tailwindDefaults = buildTokenTable(tailwindThemeSource).table;

  // The app's own :root, in the order the author wrote it, with their comments.
  const customProperties = authored.declarations
    .filter((d) => d.selector === ":root" && d.property.startsWith("--"))
    .map((d) => ({
      name: d.property,
      authored: d.value,
      ...reduce(d.value, table),
      alias: d.value.trim().startsWith("var(") ? d.value.trim() : null,
      comment: d.comment || null,
    }));

  const themeBlock = authored.declarations
    .filter((d) => d.selector === "@theme inline")
    .map((d) => ({ name: d.property, value: d.value, comment: d.comment || null }));

  const isProse = (selector) => selector.includes(".prose-editor");
  const proseRules = groupRules(authored.declarations.filter((d) => isProse(d.selector)), table);
  const componentRules = groupRules(
    authored.declarations.filter(
      (d) =>
        !isProse(d.selector) &&
        d.selector !== ":root" &&
        d.selector !== "@theme inline" &&
        !d.property.startsWith("--"),
    ),
    table,
  );

  const dropped = new Map();
  const usedScales = collectUsedScales(utilities, dropped);

  const census = runCensus([join(webRoot, "src")], repoRoot);

  return {
    // Provenance, deliberately without the two scan-volume counts.
    //
    // `candidatesScanned` and `filesScanned` move whenever ANY source file is
    // added, including one with no styling in it at all — so they made the
    // drift check fail on changes that moved no design value, and a check that
    // cries wolf is one people learn to run past. They are printed instead.
    //
    // `utilitiesCompiled` stays: it moves only when a class is added or
    // removed, which IS a design change and is exactly what this should catch.
    generatedFrom: {
      stylesheet: relative(repoRoot, stylesheetPath),
      layout: relative(repoRoot, layoutPath),
      tailwindVersion: toolchain.version,
      rootFontSizePx: ROOT_FONT_SIZE_PX,
      utilitiesCompiled: utilities.length,
    },
    scanVolume: { candidatesScanned: candidates.length },
    customProperties,
    themeBlock,
    themeOverrides: collectThemeOverrides(table, tailwindDefaults),
    fonts: collectFonts(readFileSync(layoutPath, "utf8")),
    usedScales,
    unreducedValues: [...dropped.values()].sort((a, b) => a.axis.localeCompare(b.axis) || a.css.localeCompare(b.css)),
    prose: proseRules,
    componentRules,
    keyframes: parseKeyframes(stylesheetSource),
    census,
    utilities,
  };
}

function groupRules(declarations, table) {
  const rules = new Map();
  for (const d of declarations) {
    const key = `${d.parents.join(" > ")}|${d.selector}`;
    const entry = rules.get(key) || {
      selector: d.selector.replace(/\s*\n\s*/g, " "),
      within: d.parents,
      declarations: [],
    };
    entry.declarations.push({ property: d.property, value: d.value, ...reduce(d.value, table), comment: d.comment || null });
    rules.set(key, entry);
  }
  return [...rules.values()];
}
