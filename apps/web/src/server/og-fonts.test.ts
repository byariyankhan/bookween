import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { isRenderableInOgCard } from "./og-fonts";

describe("OG card eligibility", () => {
  it("ships the font and licence it claims to read", () => {
    for (const file of ["Inter-Bold.ttf", "OFL.txt"]) {
      expect(existsSync(join(process.cwd(), "public", "fonts", file)), file).toBe(true);
    }
  });

  it("accepts the scripts Inter draws correctly", () => {
    expect(isRenderableInOgCard("Why continents have the names they do")).toBe(true);
    expect(isRenderableInOgCard("Ariyan Khan", "Researcher")).toBe(true);
    expect(isRenderableInOgCard("Türkçe düşünce ve yazı")).toBe(true);
    expect(isRenderableInOgCard("Русский текст")).toBe(true);
    expect(isRenderableInOgCard("Un año — de ideas, “citadas”")).toBe(true);
  });

  // The bug this whole rule exists for: satori renders these with every
  // glyph present and the vowels in the wrong place, which reads as broken
  // to anyone who can read the script.
  it("refuses scripts satori cannot shape", () => {
    expect(isRenderableInOgCard("মহাদেশগুলোর নাম")).toBe(false);
    expect(isRenderableInOgCard("हिन्दी लेख")).toBe(false);
    expect(isRenderableInOgCard("مقال عربي")).toBe(false);
    expect(isRenderableInOgCard("日本語の記事")).toBe(false);
    expect(isRenderableInOgCard("บทความไทย")).toBe(false);
  });

  it("refuses a card where ANY drawn string is unrenderable", () => {
    // An English title by a writer whose name is Bengali: the language
    // field says english, and the card would still come out broken.
    expect(isRenderableInOgCard("An English title", "আরিয়ান খান")).toBe(false);
  });

  it("treats missing parts as no obstacle", () => {
    expect(isRenderableInOgCard("A title", null, undefined)).toBe(true);
  });
});
