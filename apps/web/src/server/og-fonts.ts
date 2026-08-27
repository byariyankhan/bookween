import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Fonts and the eligibility rule for generated share cards.
//
// The rule is not "does a font have these glyphs". It is "will satori draw
// this string correctly", and those are different questions — which is only
// obvious once you render one. Bengali was in scope here until the card was
// actually rendered and read: satori does no complex text shaping, so the
// pre-base vowel sign that Bengali writes after a consonant and displays
// BEFORE it stays where it was typed. "মহাদেশ" came out "মহাদশে", "কেন" as
// "কনে". Every glyph present, every word wrong — and wrong in a way only a
// Bengali reader would catch, on the platform's most public surface.
//
// So the bundled font is Latin/Cyrillic/Greek only, and eligibility is
// decided by inspecting the characters about to be drawn rather than by the
// language the article declares. That also covers the case the language
// field cannot: an English-tagged article with a Bengali title, or a Latin
// title by an author whose display name is Bengali.

const FONT_DIR = join(process.cwd(), "public", "fonts");

// Basic Latin and Latin-1, Latin Extended-A/B, Greek, Cyrillic, general
// punctuation, currency and the arrows/dashes titles actually use. Anything
// outside this — every Indic, Arabic, Hebrew, CJK, Thai script, and emoji —
// makes the card ineligible.
const RENDERABLE = /^[ -ɏͰ-ӿ‐-›₠-₿\s]*$/u;

export function isRenderableInOgCard(...parts: (string | null | undefined)[]): boolean {
  return parts.every((part) => !part || RENDERABLE.test(part));
}

export type OgFont = {
  name: string;
  data: ArrayBuffer;
  weight: 700;
  style: "normal";
};

// Read once per process: ~326KB that never changes, on a path every social
// crawler's fetch would otherwise pay for.
let cached: OgFont[] | null = null;

export async function ogFonts(): Promise<OgFont[]> {
  if (cached) return cached;
  const inter = await readFile(join(FONT_DIR, "Inter-Bold.ttf"));
  cached = [{ name: "Inter", data: toArrayBuffer(inter), weight: 700, style: "normal" }];
  return cached;
}

function toArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}
