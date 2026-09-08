/**
 * Emits SwiftUI constants from the same model the Kotlin emitter reads.
 *
 * Same naming discipline, same reason: a constant named after its value cannot
 * drift from the web, and cannot acquire an opinion about what the value is
 * for. Where SwiftUI's model genuinely differs from CSS — line spacing, shadows,
 * dynamic type — the difference is written down in a comment rather than
 * papered over with a number that looks close.
 */

import { parseColour, toSwiftComponents } from "../colour.mjs";

const HEADER = (model) => `// GENERATED FILE — DO NOT EDIT BY HAND.
//
// Read out of the web app and compiled by Tailwind ${model.generatedFrom.tailwindVersion}, the same
// compiler the production build uses, so these are the numbers the website
// renders rather than numbers someone read off a screen.
//
//   source stylesheet : ${model.generatedFrom.stylesheet}
//   fonts declared in : ${model.generatedFrom.layout}
//   root font size    : ${model.generatedFrom.rootFontSizePx}px (rem converted at this rate)
//
// Regenerate with:  node packages/design-tokens/bin/generate.mjs
// Verify in CI with: node packages/design-tokens/bin/generate.mjs --check

import SwiftUI

`;

function identifier(text) {
  const camel = String(text)
    .replace(/[^a-zA-Z0-9]+(.)?/g, (_, ch) => (ch ? ch.toUpperCase() : ""))
    .replace(/^[0-9]/, (d) => `n${d}`);
  return camel.charAt(0).toLowerCase() + camel.slice(1);
}

function classNote(entry, indent = "    ") {
  if (!entry.classes?.length) return "";
  const shown = entry.classes.slice(0, 6).join(", ");
  const more = entry.classes.length > 6 ? `, +${entry.classes.length - 6} more` : "";
  return `${indent}/// web: ${shown}${more}\n`;
}

function colourLiteral(colour) {
  const c = toSwiftComponents(colour);
  // .sRGB explicitly: the default Color(red:green:blue:) initialiser is already
  // sRGB, but naming it means a later change to a display-P3 asset catalogue
  // cannot silently widen these values.
  return `Color(.sRGB, red: ${c.red}, green: ${c.green}, blue: ${c.blue}, opacity: ${c.opacity})`;
}

function block(name, doc, body) {
  return [`/// ${doc}`, `public enum ${name} {`, ...body, "}"].join("\n");
}

export function emitSwift(model) {
  const scale = model.usedScales;
  const unparsed = [];

  const palette = [];
  for (const property of model.customProperties) {
    if (!property.name.startsWith("--color-")) continue;
    const colour = parseColour(property.css);
    if (!colour) {
      unparsed.push(property);
      palette.push(`    // ${property.name} = ${property.css} — not a plain colour; set it on the platform`);
      continue;
    }
    if (property.comment) {
      for (const line of property.comment.split("\n")) palette.push(`    // ${line}`.trimEnd());
    }
    palette.push(`    public static let ${identifier(property.name.replace("--color-", ""))} = ${colourLiteral(colour)}  // ${property.css}`);
  }

  const usedColours = [];
  const seen = new Set();
  for (const entry of scale.colour ?? []) {
    const colour = parseColour(entry.css);
    if (!colour) {
      usedColours.push(`    // unparsed: ${entry.css}`);
      continue;
    }
    const key = `${colour.r}_${colour.g}_${colour.b}_${colour.a}`;
    if (seen.has(key)) continue;
    seen.add(key);
    usedColours.push(classNote(entry).trimEnd());
    usedColours.push(`    public static let c${key} = ${colourLiteral(colour)}  // ${entry.css}`);
  }

  const scaleBlock = (name, doc, entries, render) =>
    block(name, doc, (entries ?? []).flatMap((entry) => {
      const note = classNote(entry).trimEnd();
      return note ? [note, `    ${render(entry)}`] : [`    ${render(entry)}`];
    }));

  const blocks = [
    HEADER(model),
    block("BookweenPalette", "The named palette, straight from :root in globals.css.", palette),
    block("BookweenColorsUsed", "Every colour the compiled stylesheet paints, alpha variants included.", usedColours),
    scaleBlock("BookweenFontSize", "Font sizes in CSS pixels. On iOS a point is a CSS pixel at 1x, so these transfer directly.", scale.fontSize, (e) => `public static let ${e.name}: CGFloat = ${e.px}`),
    block("BookweenLineHeight", [
      "CSS line-heights.",
      "///",
      "/// A bare number is a multiplier of the font size. SwiftUI's .lineSpacing is",
      "/// EXTRA space between lines, not the total, so the conversion is:",
      "///     lineSpacing = fontSize * ratio - fontSize",
      "/// Using the ratio directly as lineSpacing sets lines roughly twice as far",
      "/// apart as the web, which is the single easiest way to make a ported",
      "/// article page look wrong.",
    ].join("\n/// "), (scale.lineHeight ?? []).map((e) =>
      e.px !== null ? `    public static let ${e.name}: CGFloat = ${e.px}` : `    public static let ${e.name}: CGFloat = ${e.number}`)),
    block("BookweenLetterSpacing", [
      "Letter spacing.",
      "///",
      "/// SwiftUI's .tracking takes POINTS, and CSS em is relative to the element's",
      "/// own font size, so an em value must be multiplied by the font size at the",
      "/// call site: .tracking(BookweenLetterSpacing.emneg0_015 * fontSize).",
    ].join("\n/// "), (scale.letterSpacing ?? []).map((e) =>
      e.unit === "em"
        ? `    public static let ${e.name}: CGFloat = ${e.number}  // em — multiply by the font size`
        : `    public static let ${e.name}: CGFloat = ${e.px}  // points`)),
    scaleBlock("BookweenFontWeight", "Weights in use.", scale.fontWeight, (e) => `public static let ${e.name} = Font.Weight.${swiftWeight(e.number)}  // ${e.number}`),
    scaleBlock("BookweenRadius", "Corner radii. rounded-xs/sm/xl carry Bookween's values, not Tailwind's.", scale.radius, (e) => `public static let ${e.name}: CGFloat = ${e.px}`),
    scaleBlock("BookweenSpacing", "Padding, margin and gap values in use.", scale.spacing, (e) => `public static let ${e.name}: CGFloat = ${e.px}`),
    scaleBlock("BookweenSize", "Width and height values in use.", scale.size, (e) => `public static let ${e.name}: CGFloat = ${e.px}`),
    scaleBlock("BookweenPosition", "Offsets used for absolute positioning.", scale.position, (e) => `public static let ${e.name}: CGFloat = ${e.px}`),
    scaleBlock("BookweenBorderWidth", "Border widths in use.", scale.borderWidth, (e) => `public static let ${e.name}: CGFloat = ${e.px}`),
    scaleBlock("BookweenFraction", "Percentages of the parent. Not points — multiply a measured container size, or use .frame with a relative width.", scale.fraction, (e) => `public static let ${e.name}: CGFloat = ${e.number / 100}  // ${e.css}`),
    scaleBlock("BookweenOpacity", "Opacity values in use.", scale.opacity, (e) => `public static let ${e.name}: Double = ${e.unit === "%" ? e.number / 100 : e.number}`),
    scaleBlock("BookweenZIndex", "Stacking order.", scale.zIndex, (e) => `public static let ${e.name}: Double = ${e.number}`),
    scaleBlock("BookweenDuration", "Transition durations in seconds, as SwiftUI animations take them.", scale.duration, (e) => `public static let ${e.name}: Double = ${(e.unit === "s" ? e.number : e.number / 1000)}`),
    block("BookweenEasing", "Timing functions, as unit-curve control points for Animation.timingCurve.", (scale.easing ?? []).flatMap((entry) => {
      const match = /cubic-bezier\(([^)]*)\)/.exec(entry.css);
      if (!match) return [`    // ${entry.css} — not a cubic-bezier`];
      const [a, b, c, d] = match[1].split(",").map((n) => parseFloat(n));
      return [
        classNote(entry).trimEnd(),
        `    public static func ${identifier(entry.classes[0] || "curve")}(_ duration: Double) -> Animation { .timingCurve(${a}, ${b}, ${c}, ${d}, duration: duration) }  // ${entry.css}`,
      ];
    })),
    block("BookweenShadow", [
      "CSS box-shadows, transcribed rather than converted.",
      "///",
      "/// SwiftUI's .shadow(color:radius:x:y:) uses a Gaussian radius; CSS blur is",
      "/// roughly twice that, so radius ≈ cssBlur / 2 is the usual approximation.",
      "/// It is an approximation. These are listed so the choice is made knowingly.",
    ].join("\n/// "), (scale.shadow ?? []).filter((e) => e.css !== "0 0 #0000").map((e) => `    // ${e.css}  — web: ${e.classes.slice(0, 3).join(", ")}`)),
    block("BookweenFont", "The four Google faces the site loads. Bundle these exact families.", model.fonts.flatMap((font) => [
      `    /// ${font.googleFamily} — css var ${font.cssVariable}, subsets ${JSON.stringify(font.subsets)}, display ${font.display}`,
      `    public static let ${identifier(font.binding)} = "${font.googleFamily}"`,
    ])),
    layoutDependentBlock(model),
    block("BookweenProse", "The article reading styles — .prose-editor in globals.css, rule by rule.", model.prose.flatMap((rule) => [
      `    // ${rule.selector}`,
      ...rule.declarations.map((d) => `    //   ${d.property}: ${d.px !== null ? `${d.px}px` : d.css}`),
    ])),
  ];

  return { text: blocks.join("\n\n") + "\n", unparsed };
}

function swiftWeight(n) {
  const map = { 100: "ultraLight", 200: "thin", 300: "light", 400: "regular", 500: "medium", 600: "semibold", 700: "bold", 800: "heavy", 900: "black" };
  return map[n] ?? "regular";
}

/** Values the browser resolves against the running layout. Listed, never dropped. */
function layoutDependentBlock(model) {
  const lines = [
    "// ── Values that depend on the layout, and cannot be constants ──────────",
    "//",
  ];
  for (const entry of model.unreducedValues) {
    lines.push(`//   ${entry.property}: ${entry.css}`);
    lines.push(`//     web: ${entry.classes.slice(0, 3).join(", ")}`);
    if (entry.css.includes("safe-area-inset")) {
      lines.push("//     ios: safeAreaInsets — .safeAreaPadding or the geometry proxy, not a constant");
    } else if (entry.css.includes("infinity")) {
      lines.push("//     ios: Capsule() (a fully rounded end, not a large radius)");
    } else if (/100dvh|100vh|100vw|100%/.test(entry.css)) {
      lines.push("//     ios: GeometryReader — the container size minus the fixed part");
    }
    lines.push("//");
  }
  return lines.join("\n");
}
