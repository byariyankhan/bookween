#!/usr/bin/env node
// The verification badge family, carried from the web to Android.
//
// The founder's rule is that a badge change is ONE edit: the web draws every
// badge through `WriterBadge` -> `CategoryBadgeIcon`, and nothing renders
// badge markup of its own. Hand-copying fourteen icon paths into Kotlin would
// have broken that rule the first time an icon changed, so this reads
// `verification-badges.tsx` — the web's own source, not a copy of it — and
// writes the Android vector drawables from it.
//
//   node apps/android/tools/generate-badge-drawables.mjs            (write)
//   node apps/android/tools/generate-badge-drawables.mjs --check    (verify)
//
// Run it after touching the icon family on either side.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SOURCE = join(here, "../../web/src/components/verification/verification-badges.tsx");
const OUT = join(here, "../core/design/src/main/res/drawable");
const PREFIX = "ic_badge_";

const check = process.argv.includes("--check");

/** camelCase icon function name -> the slug the web's BADGE_ICONS maps it to. */
function slugMap(source) {
  const block = source.match(/const BADGE_ICONS[^{]*\{([\s\S]*?)\n\};/);
  if (!block) throw new Error("BADGE_ICONS map not found");
  const map = new Map();
  for (const line of block[1].split("\n")) {
    const m = line.match(/^\s*"?([a-z-]+)"?:\s*([A-Za-z]+),/);
    if (m) map.set(m[2], m[1]);
  }
  // The fallback is part of the family: a category added from the admin panel
  // before its icon lands here renders the seal on the web, and must render
  // the seal on a phone rather than nothing at all.
  map.set("GenericSealIcon", "generic");
  return map;
}

/** The children of one icon component's <svg>. */
function bodyOf(source, fn) {
  const start = source.indexOf(`function ${fn}(props: IconProps)`);
  if (start < 0) throw new Error(`icon ${fn} not found`);
  const open = source.indexOf("<svg", start);
  const close = source.indexOf("</svg>", open);
  return source.slice(source.indexOf(">", open) + 1, close);
}

const num = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`not a number: ${v}`);
  // Trailing zeros differ between platforms and mean nothing here.
  return String(Number(n.toFixed(5)));
};

/** A rounded rectangle as a path, because Android vectors have no <rect>. */
function rectPath(x, y, w, h, r) {
  const [X, Y, W, H] = [Number(x), Number(y), Number(w), Number(h)];
  const R = Math.min(Number(r) || 0, W / 2, H / 2);
  if (R === 0) {
    return `M${num(X)},${num(Y)}H${num(X + W)}V${num(Y + H)}H${num(X)}Z`;
  }
  return (
    `M${num(X + R)},${num(Y)}` +
    `H${num(X + W - R)}A${num(R)},${num(R)} 0 0 1 ${num(X + W)},${num(Y + R)}` +
    `V${num(Y + H - R)}A${num(R)},${num(R)} 0 0 1 ${num(X + W - R)},${num(Y + H)}` +
    `H${num(X + R)}A${num(R)},${num(R)} 0 0 1 ${num(X)},${num(Y + H - R)}` +
    `V${num(Y + R)}A${num(R)},${num(R)} 0 0 1 ${num(X + R)},${num(Y)}Z`
  );
}

/** A circle as two half-arcs — one arc of 360 degrees is undefined. */
function circlePath(cx, cy, r) {
  const [C, D, R] = [Number(cx), Number(cy), Number(r)];
  return (
    `M${num(C - R)},${num(D)}` +
    `A${num(R)},${num(R)} 0 1 0 ${num(C + R)},${num(D)}` +
    `A${num(R)},${num(R)} 0 1 0 ${num(C - R)},${num(D)}Z`
  );
}

const attr = (tag, name) => {
  const quoted = tag.match(new RegExp(`${name}="([^"]*)"`));
  if (quoted) return quoted[1];
  const braced = tag.match(new RegExp(`${name}=\\{([^}]*)\\}`));
  return braced ? braced[1] : null;
};

/**
 * One icon's shapes, as {data, strokeWidth, rotation}.
 *
 * Every shape in this family is stroked, never filled — that is what makes
 * the icons read as one set, and it is why nothing here emits a fillColor.
 */
function shapesOf(body) {
  const shapes = [];
  for (const tag of body.match(/<(path|rect|circle)\b[^>]*\/>/g) ?? []) {
    const width = attr(tag, "strokeWidth");
    const transform = attr(tag, "transform");
    let rotation = null;
    if (transform) {
      const m = transform.match(/rotate\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*\)/);
      if (!m) throw new Error(`unsupported transform: ${transform}`);
      rotation = { angle: m[1], px: m[2], py: m[3] };
    }
    let data;
    if (tag.startsWith("<path")) {
      data = attr(tag, "d");
    } else if (tag.startsWith("<rect")) {
      data = rectPath(attr(tag, "x"), attr(tag, "y"), attr(tag, "width"), attr(tag, "height"), attr(tag, "rx"));
    } else {
      data = circlePath(attr(tag, "cx"), attr(tag, "cy"), attr(tag, "r"));
    }
    if (!data) throw new Error(`shape with no geometry: ${tag}`);
    shapes.push({ data, strokeWidth: width ?? "2", rotation });
  }
  if (shapes.length === 0) throw new Error("icon has no shapes");
  return shapes;
}

function drawable(shapes) {
  const path = (s, indent) =>
    `${indent}<path\n` +
    `${indent}    android:pathData="${s.data}"\n` +
    `${indent}    android:strokeColor="#FFFFFFFF"\n` +
    `${indent}    android:strokeWidth="${s.strokeWidth}"\n` +
    `${indent}    android:strokeLineCap="round"\n` +
    `${indent}    android:strokeLineJoin="round" />`;

  const parts = shapes.map((s) =>
    s.rotation
      ? `    <group\n` +
        `        android:rotation="${s.rotation.angle}"\n` +
        `        android:pivotX="${s.rotation.px}"\n` +
        `        android:pivotY="${s.rotation.py}">\n` +
        `${path(s, "        ")}\n` +
        `    </group>`
      : path(s, "    "),
  );

  // No android:tint. The house style for these files (ic_thumbs_up.xml and
  // the rest) is a white stroke tinted at the call site, so a badge can be
  // white-on-accent here and accent-on-surface somewhere else.
  return (
    `<?xml version="1.0" encoding="utf-8"?>\n` +
    `<!-- Generated from verification-badges.tsx by\n` +
    `     apps/android/tools/generate-badge-drawables.mjs. Do not edit. -->\n` +
    `<vector xmlns:android="http://schemas.android.com/apk/res/android"\n` +
    `    android:width="24dp" android:height="24dp"\n` +
    `    android:viewportWidth="24" android:viewportHeight="24">\n` +
    parts.join("\n") +
    `\n</vector>\n`
  );
}

const source = readFileSync(SOURCE, "utf8");
const slugs = slugMap(source);
mkdirSync(OUT, { recursive: true });

const written = new Map();
for (const [fn, slug] of slugs) {
  written.set(`${PREFIX}${slug.replace(/-/g, "_")}.xml`, drawable(shapesOf(bodyOf(source, fn))));
}

// A slug removed from the web must not leave a drawable behind that nothing
// draws and no one notices is stale.
const stale = readdirSync(OUT).filter((f) => f.startsWith(PREFIX) && !written.has(f));

let bad = 0;
for (const [name, body] of written) {
  const path = join(OUT, name);
  const current = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (current === body) continue;
  if (check) {
    console.error(`${current === null ? "missing" : "stale"}: ${name}`);
    bad += 1;
  } else {
    writeFileSync(path, body);
  }
}
for (const name of stale) {
  console.error(`${check ? "orphan" : "orphan (delete it)"}: ${name}`);
  bad += 1;
}

if (bad > 0) {
  console.error(
    check
      ? `\n${bad} badge drawable(s) out of sync — run: node apps/android/tools/generate-badge-drawables.mjs`
      : "",
  );
  process.exit(1);
}
console.log(`${written.size} badge drawables ${check ? "in sync" : "written"}`);
