/**
 * Emits Compose constants for every value the web app renders.
 *
 * The naming rule is the point: a constant is named after its VALUE, never
 * after a role. `sp13` can only ever mean thirteen pixels, so a Compose screen
 * that reads `BookweenFontSize.sp13` is provably the same size as the web class
 * `text-[13px]` that produced it. A name like `cardTitle` would be a judgement
 * about what 13px is for, and the first time two screens disagreed about that,
 * someone would change a number to fit the name. The founder's rule is that the
 * web UI is the specification; this file is a transcript of it, not an opinion
 * about it.
 */

import { parseColour, toArgbLiteral } from "../colour.mjs";

const HEADER = (model) => `// GENERATED FILE — DO NOT EDIT BY HAND.
//
// Every value below was read out of the web app and compiled by Tailwind
// ${model.generatedFrom.tailwindVersion} — the same compiler the production build uses — so these
// are the numbers the website renders, not numbers someone read off a screen.
//
//   source stylesheet : ${model.generatedFrom.stylesheet}
//   fonts declared in : ${model.generatedFrom.layout}
//   root font size    : ${model.generatedFrom.rootFontSizePx}px (rem values are converted at this rate)
//   utilities compiled: ${model.generatedFrom.utilitiesCompiled}
//
// Regenerate with:  node packages/design-tokens/bin/generate.mjs
// Verify in CI with: node packages/design-tokens/bin/generate.mjs --check
//
// If a value here looks wrong, the web is wrong too — fix it there and
// regenerate. Editing this file makes the apps disagree with the site.

package com.bookween.tokens

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
`;

function comment(text, indent = "    ") {
  if (!text) return "";
  return text
    .split("\n")
    .map((line) => `${indent}// ${line}`.trimEnd())
    .join("\n") + "\n";
}

function classNote(entry) {
  if (!entry.classes || entry.classes.length === 0) return "";
  const shown = entry.classes.slice(0, 6).join(", ");
  const more = entry.classes.length > 6 ? `, +${entry.classes.length - 6} more` : "";
  return `    // web: ${shown}${more}\n`;
}

function colourObject(model) {
  const lines = [];
  const unparsed = [];
  lines.push("/** The named palette, straight from :root in globals.css. */");
  lines.push("object BookweenPalette {");
  for (const property of model.customProperties) {
    if (!property.name.startsWith("--color-")) continue;
    const colour = parseColour(property.css);
    const identifier = toIdentifier(property.name.replace("--color-", ""));
    if (!colour) {
      unparsed.push(property);
      lines.push(`    // ${property.name} = ${property.css}  — not a plain colour; set it on the platform`);
      continue;
    }
    if (property.comment) lines.push(comment(property.comment).trimEnd());
    const alias = property.alias ? `  (declared as ${property.alias})` : "";
    lines.push(`    val ${identifier} = Color(${toArgbLiteral(colour)})  // ${property.name} = ${property.css}${alias}`);
  }
  lines.push("}");
  return { text: lines.join("\n"), unparsed };
}

function usedColourObject(model) {
  const lines = ["/**", " * Every colour the compiled stylesheet actually paints, including the", " * alpha variants Tailwind builds with color-mix (bg-accent/10 and friends).", " */", "object BookweenColorsUsed {"];
  const seen = new Set();
  for (const entry of model.usedScales.colour ?? []) {
    const colour = parseColour(entry.css);
    if (!colour) {
      lines.push(`    // unparsed: ${entry.css}  (web: ${entry.classes.slice(0, 3).join(", ")})`);
      continue;
    }
    const literal = toArgbLiteral(colour);
    const identifier = `c${literal.slice(2)}`;
    if (seen.has(identifier)) continue;
    seen.add(identifier);
    lines.push(classNote(entry).trimEnd());
    lines.push(`    val ${identifier} = Color(${literal})  // ${entry.css}`);
  }
  lines.push("}");
  return lines.join("\n");
}

function toIdentifier(text) {
  const camel = String(text)
    .replace(/[^a-zA-Z0-9]+(.)?/g, (_, ch) => (ch ? ch.toUpperCase() : ""))
    .replace(/^[0-9]/, (d) => `n${d}`);
  return camel.charAt(0).toLowerCase() + camel.slice(1);
}

function scaleObject(name, doc, entries, render) {
  const lines = [`/** ${doc} */`, `object ${name} {`];
  for (const entry of entries) {
    lines.push(classNote(entry).trimEnd());
    lines.push(`    ${render(entry)}`);
  }
  lines.push("}");
  return lines.join("\n");
}

function proseObject(model) {
  const lines = [
    "/**",
    " * The article reading styles — .prose-editor in globals.css.",
    " *",
    " * This is the one place in the product where the type is the product, so it",
    " * is transcribed rule by rule rather than reduced to a scale. Line heights",
    " * are CSS multipliers: Compose's lineHeight is absolute, so multiply by the",
    " * font size, and set LineHeightStyle(trim = None, alignment = Center) or the",
    " * first and last lines will sit tighter than they do in a browser.",
    " */",
    "object BookweenProse {",
  ];
  for (const rule of model.prose) {
    const identifier = toIdentifier(rule.selector.replace(".prose-editor", "prose").replace(/[^a-zA-Z0-9]+/g, " ").trim());
    lines.push(`    // ${rule.selector}`);
    for (const declaration of rule.declarations) {
      const value = declaration.px !== null ? `${declaration.px}px` : declaration.css;
      lines.push(`    //   ${declaration.property}: ${value}`);
    }
    const fontSize = rule.declarations.find((d) => d.property === "font-size");
    const lineHeight = rule.declarations.find((d) => d.property === "line-height");
    const weight = rule.declarations.find((d) => d.property === "font-weight");
    const tracking = rule.declarations.find((d) => d.property === "letter-spacing");
    const marginTop = rule.declarations.find((d) => d.property === "margin-top");
    const marginBottom = rule.declarations.find((d) => d.property === "margin-bottom");
    if (!fontSize && !marginBottom && !lineHeight) continue;
    const parts = [];
    if (fontSize?.px !== undefined && fontSize?.px !== null) parts.push(`fontSize = ${fontSize.px}.sp`);
    if (lineHeight) parts.push(lineHeight.px !== null ? `lineHeight = ${lineHeight.px}.sp` : `lineHeightRatio = ${lineHeight.number}f`);
    if (weight?.number) parts.push(`fontWeight = FontWeight(${weight.number})`);
    if (tracking) parts.push(tracking.unit === "em" ? `letterSpacing = ${tracking.number}.em` : `letterSpacing = ${tracking.px}.sp`);
    if (marginTop?.px !== undefined && marginTop?.px !== null) parts.push(`marginTop = ${marginTop.px}.dp`);
    if (marginBottom?.px !== undefined && marginBottom?.px !== null) parts.push(`marginBottom = ${marginBottom.px}.dp`);
    if (parts.length) lines.push(`    val ${identifier} = ProseStyle(${parts.join(", ")})`);
  }
  lines.push("}");
  lines.push("");
  lines.push("/** A transcript of one CSS rule. lineHeightRatio is a multiplier, not a size. */");
  lines.push("data class ProseStyle(");
  lines.push("    val fontSize: TextUnit? = null,");
  lines.push("    val lineHeight: TextUnit? = null,");
  lines.push("    val lineHeightRatio: Float? = null,");
  lines.push("    val fontWeight: FontWeight? = null,");
  lines.push("    val letterSpacing: TextUnit? = null,");
  lines.push("    val marginTop: androidx.compose.ui.unit.Dp? = null,");
  lines.push("    val marginBottom: androidx.compose.ui.unit.Dp? = null,");
  lines.push(")");
  return lines.join("\n");
}

function fontObject(model) {
  const lines = [
    "/**",
    " * The four Google faces the site loads. Bundle these exact families in the",
    " * app — a system substitute changes the metrics, and Bengali is where that",
    " * shows first: layout.tsx records a Bengali title rendering many times its",
    " * declared size once the stack fell through to a system fallback.",
    " */",
    "object BookweenFont {",
  ];
  for (const font of model.fonts) {
    lines.push(`    // ${font.googleFamily} — css var ${font.cssVariable}, subsets ${JSON.stringify(font.subsets)}, display ${font.display}`);
    lines.push(`    //   weights: ${Array.isArray(font.weights) ? font.weights.join(", ") : font.weights}`);
    lines.push(`    const val ${toIdentifier(font.binding)} = "${font.googleFamily}"`);
  }
  const sans = model.customProperties.find((p) => p.name === "--font-sans");
  lines.push(`    // --font-sans stack : ${model.themeBlock.find((t) => t.name === "--font-sans")?.value ?? sans?.authored ?? "see globals.css"}`);
  lines.push(`    // --font-serif stack: ${model.themeBlock.find((t) => t.name === "--font-serif")?.value ?? "see globals.css"}`);
  lines.push("}");
  return lines.join("\n");
}

export function emitKotlin(model) {
  const { text: palette, unparsed } = colourObject(model);
  const scale = model.usedScales;

  const blocks = [
    HEADER(model),
    palette,
    usedColourObject(model),
    scaleObject("BookweenFontSize", "Every font size the site renders, in CSS pixels.", scale.fontSize ?? [], (e) => `val ${e.name} = ${e.px}.sp`),
    scaleObject(
      "BookweenLineHeight",
      "CSS line-heights. A bare number is a multiplier of the font size; Compose wants an absolute, so multiply.",
      scale.lineHeight ?? [],
      (e) => (e.px !== null ? `val ${e.name} = ${e.px}.sp` : `const val ${e.name} = ${e.number}f`),
    ),
    scaleObject(
      "BookweenLetterSpacing",
      "em values stay em — they scale with the font size, and flattening them to sp would be wrong at every size but one.",
      scale.letterSpacing ?? [],
      (e) => (e.unit === "em" ? `val ${e.name} = ${e.number}.em` : `val ${e.name} = ${e.px}.sp`),
    ),
    scaleObject("BookweenFontWeight", "Weights in use.", scale.fontWeight ?? [], (e) => `val ${e.name} = FontWeight(${e.number})`),
    scaleObject("BookweenRadius", "Corner radii in use. Note rounded-xs/sm/xl are Bookween's values, not Tailwind's.", scale.radius ?? [], (e) => `val ${e.name} = ${e.px}.dp`),
    scaleObject("BookweenSpacing", "Padding, margin and gap values in use.", scale.spacing ?? [], (e) => `val ${e.name} = ${e.px}.dp`),
    scaleObject("BookweenSize", "Width and height values in use.", scale.size ?? [], (e) => `val ${e.name} = ${e.px}.dp`),
    scaleObject("BookweenPosition", "Offsets used for absolute positioning.", scale.position ?? [], (e) => `val ${e.name} = ${e.px}.dp`),
    scaleObject(
      "BookweenFraction",
      "Percentages of the parent. Not dp — use fillMaxWidth(f) / fillMaxHeight(f), or a fraction of a measured parent.",
      scale.fraction ?? [],
      (e) => `const val ${e.name} = ${e.number / 100}f  // ${e.css}`,
    ),
    scaleObject("BookweenBorderWidth", "Border widths in use.", scale.borderWidth ?? [], (e) => `val ${e.name} = ${e.px}.dp`),
    scaleObject("BookweenOpacity", "Opacity values in use.", scale.opacity ?? [], (e) => `const val ${e.name} = ${e.unit === "%" ? e.number / 100 : e.number}f`),
    scaleObject("BookweenZIndex", "Stacking order. Compose has no z-index; these map to draw order and zIndex().", scale.zIndex ?? [], (e) => `const val ${e.name} = ${e.number}f`),
    scaleObject("BookweenDuration", "Transition durations, in milliseconds.", scale.duration ?? [], (e) => `const val ${e.name} = ${Math.round(e.unit === "s" ? e.number * 1000 : e.number)}`),
    easingObject(scale.easing ?? []),
    shadowObject(scale.shadow ?? []),
    fontObject(model),
    proseObject(model),
    breakpointObject(model),
    layoutDependentBlock(model),
  ];

  return { text: blocks.join("\n\n") + "\n", unparsed };
}

function easingObject(entries) {
  const lines = ["/** Timing functions in use. */", "object BookweenEasing {"];
  for (const entry of entries) {
    const match = /cubic-bezier\(([^)]*)\)/.exec(entry.css);
    const identifier = toIdentifier((entry.classes[0] || entry.css).replace(/[^a-z0-9]+/gi, " "));
    if (!match) {
      lines.push(`    // ${entry.css} — not a cubic-bezier; map it on the platform`);
      continue;
    }
    const [a, b, c, d] = match[1].split(",").map((n) => parseFloat(n));
    lines.push(classNote(entry).trimEnd());
    lines.push(`    val ${identifier}: Easing = CubicBezierEasing(${a}f, ${b}f, ${c}f, ${d}f)  // ${entry.css}`);
  }
  lines.push("}");
  return lines.join("\n");
}

function shadowObject(entries) {
  const lines = [
    "/**",
    " * CSS box-shadows, transcribed rather than converted.",
    " *",
    " * Compose has no equivalent primitive: Modifier.shadow takes an elevation and",
    " * derives its own ambient and spot shadows from the light source, so a CSS",
    " * offset/blur/colour triple has no exact counterpart. These are recorded so a",
    " * developer can match them deliberately — do not pretend an elevation is the",
    " * same shadow.",
    " */",
    "object BookweenShadow {",
  ];
  for (const entry of entries) {
    if (entry.css === "0 0 #0000") continue;
    lines.push(`    // ${entry.css}`);
    lines.push(`    //   web: ${entry.classes.slice(0, 4).join(", ")}`);
  }
  lines.push("}");
  return lines.join("\n");
}

function breakpointObject(model) {
  const lines = ["/** Breakpoints. `wide` is Bookween's own, added for the editor's sidebar. */", "object BookweenBreakpoint {"];
  for (const entry of model.themeBlock) {
    if (!entry.name.startsWith("--breakpoint-")) continue;
    const px = /^([\d.]+)rem$/.exec(entry.value.trim());
    const identifier = toIdentifier(entry.name.replace("--breakpoint-", ""));
    lines.push(`    val ${identifier} = ${px ? parseFloat(px[1]) * model.generatedFrom.rootFontSizePx : entry.value}.dp  // ${entry.value}`);
  }
  lines.push("}");
  return lines.join("\n");
}

/**
 * Values that are not numbers and never will be.
 *
 * They are listed rather than dropped. A value missing from a token file is a
 * value someone reinvents on the other platform, and these are exactly the ones
 * where reinventing goes wrong: `env(safe-area-inset-bottom)` is the gesture
 * bar, and a native screen that hard-codes a number for it is wrong on every
 * device but the one it was measured on.
 */
function layoutDependentBlock(model) {
  const lines = [
    "// ── Values that depend on the layout, and cannot be constants ──────────",
    "//",
    "// Each of these is resolved by the browser against something only the",
    "// running layout knows. The platform equivalent is named beside it.",
    "//",
  ];
  for (const entry of model.unreducedValues) {
    lines.push(`//   ${entry.property}: ${entry.css}`);
    lines.push(`//     web: ${entry.classes.slice(0, 3).join(", ")}`);
    if (entry.css.includes("safe-area-inset")) {
      lines.push("//     android: WindowInsets.systemBars / navigationBars, not a constant");
    } else if (entry.css.includes("infinity")) {
      lines.push("//     android: CircleShape (a fully rounded end, not a large radius)");
    } else if (/100dvh|100vh|100vw|100%/.test(entry.css)) {
      lines.push("//     android: measure the parent — fillMaxHeight/Width minus the fixed part");
    }
    lines.push("//");
  }
  return lines.join("\n");
}
