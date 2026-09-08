/**
 * Reads the colour spellings this stylesheet actually produces, into channels.
 *
 * Four forms turn up in the compiled CSS and all four have to be understood,
 * because a colour this file cannot parse is a colour someone types into Kotlin
 * by hand — which is how apps/web/src/app/og/article/[slug]/route.tsx ended up holding
 * a canvas colour that no longer matches globals.css.
 */

const HEX = /^#([0-9a-f]{3,8})$/i;
const RGB = /^rgba?\(([^)]*)\)$/i;
const COLOR_MIX = /^color-mix\(\s*in\s+[a-z-]+\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*transparent\s*\)$/i;

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

function channel(text) {
  const value = text.trim();
  if (value.endsWith("%")) return clamp(Math.round((parseFloat(value) / 100) * 255), 0, 255);
  return clamp(Math.round(parseFloat(value)), 0, 255);
}

function alpha(text) {
  if (text === undefined) return 1;
  const value = String(text).trim();
  if (value === "") return 1;
  if (value.endsWith("%")) return clamp(parseFloat(value) / 100, 0, 1);
  return clamp(parseFloat(value), 0, 1);
}

/**
 * `color-mix(in oklab, #0f6b57 10%, transparent)` is what Tailwind emits for
 * `bg-accent/10`.
 *
 * Mixing with `transparent` is the one case where the interpolation space does
 * not change the answer. CSS Color 5 interpolates in premultiplied alpha, and
 * `transparent` is rgba(0,0,0,0) — premultiplied, that contributes nothing to
 * any channel. So the result is the first colour at the given alpha, in any
 * space, and a straight alpha on the same RGB is exact rather than an
 * approximation. (This holds ONLY for a mix with transparent; a mix of two
 * opaque colours in oklab is genuinely different from mixing them in sRGB, and
 * this function deliberately does not try to handle that case.)
 */
export function parseColour(css) {
  const value = String(css).trim();

  const mix = COLOR_MIX.exec(value);
  if (mix) {
    const base = parseColour(mix[1]);
    if (!base) return null;
    return { ...base, a: clamp(base.a * (parseFloat(mix[2]) / 100), 0, 1), from: "color-mix-with-transparent" };
  }

  const hex = HEX.exec(value);
  if (hex) {
    const digits = hex[1];
    const expand = (s) => parseInt(s.length === 1 ? s + s : s, 16);
    if (digits.length === 3 || digits.length === 4) {
      return {
        r: expand(digits[0]), g: expand(digits[1]), b: expand(digits[2]),
        a: digits.length === 4 ? expand(digits[3]) / 255 : 1,
        from: "hex",
      };
    }
    if (digits.length === 6 || digits.length === 8) {
      return {
        r: parseInt(digits.slice(0, 2), 16),
        g: parseInt(digits.slice(2, 4), 16),
        b: parseInt(digits.slice(4, 6), 16),
        a: digits.length === 8 ? parseInt(digits.slice(6, 8), 16) / 255 : 1,
        from: "hex",
      };
    }
    return null;
  }

  const rgb = RGB.exec(value);
  if (rgb) {
    // Both spellings occur: legacy `rgba(0, 0, 0, 0.18)` and modern
    // `rgb(0 0 0 / 0.18)`. globals.css uses the modern one for --shadow-card.
    const body = rgb[1];
    const [colourPart, alphaPart] = body.includes("/") ? body.split("/") : [body, undefined];
    const parts = colourPart.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    if (parts.length < 3) return null;
    return {
      r: channel(parts[0]),
      g: channel(parts[1]),
      b: channel(parts[2]),
      a: alpha(alphaPart ?? parts[3]),
      from: "rgb",
    };
  }

  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0, from: "keyword" };
  if (value === "currentcolor" || value === "currentColor") return null;

  return null;
}

/** 0xAARRGGBB, the literal Compose's Color(Long) constructor wants. */
export function toArgbLiteral(colour) {
  const byte = (n) => Math.round(n).toString(16).padStart(2, "0").toUpperCase();
  return `0x${byte(colour.a * 255)}${byte(colour.r)}${byte(colour.g)}${byte(colour.b)}`;
}

/** SwiftUI takes 0-1 components; sRGB is forced so no display-P3 widening occurs. */
export function toSwiftComponents(colour) {
  const f = (n) => (Math.round((n / 255) * 1e6) / 1e6).toString();
  return {
    red: f(colour.r),
    green: f(colour.g),
    blue: f(colour.b),
    opacity: (Math.round(colour.a * 1e6) / 1e6).toString(),
  };
}
