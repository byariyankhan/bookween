import { describe, expect, it } from "vitest";
import { slugify, slugLookupCandidates } from "@/lib/slugify";

// Every case here is a bug this function actually had. Bengali titles are
// normal on Bookween, not an edge case, and the first version of slugify
// kept only [a-z0-9] — so a title written entirely in Bengali produced an
// empty slug and every such article published to /article/untitled.
describe("slugify", () => {
  it("keeps Bengali letters instead of stripping them to nothing", () => {
    expect(slugify("নদীর ধারে")).toBe("নদীর-ধারে");
  });

  it("keeps combining marks, which are part of the word and not punctuation", () => {
    // The vowel sign in "কী" and the virama that joins a conjunct both live
    // in Unicode category M. Dropping \p{M} corrupts the word rather than
    // just removing punctuation.
    const slug = slugify("কী বলছি");
    expect(slug).toContain("কী");
  });

  it("gives the same slug whether the title arrived precomposed or decomposed", () => {
    // ড় is either one codepoint (U+09DC) or ড + nukta (U+09A1 U+09BC).
    // They look identical; without NFC normalisation a later URL lookup for
    // the visible title would miss the stored row.
    const precomposed = "ড়া";
    const decomposed = "ড়া";
    expect(precomposed).not.toBe(decomposed);
    expect(slugify(precomposed)).toBe(slugify(decomposed));
  });

  it("collapses punctuation and spaces to single hyphens, with none at the ends", () => {
    expect(slugify("  Hello,   World!!  ")).toBe("hello-world");
  });

  it("returns empty for a title with no letters or digits at all", () => {
    // Callers fall back to "untitled" for this; the point is that it is the
    // genuinely-empty case, not any non-Latin title.
    expect(slugify("🙂🙂")).toBe("");
  });

  it("caps length at a word boundary rather than mid-word", () => {
    const slug = slugify(Array.from({ length: 30 }, () => "word").join(" "));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith("-")).toBe(false);
    expect(slug.split("-").at(-1)).toBe("word");
  });
});

describe("slugLookupCandidates", () => {
  it("offers both the decoded and raw forms, since Next may hand over either", () => {
    const encoded = encodeURIComponent("নদীর");
    expect(slugLookupCandidates(encoded)).toContain("নদীর");
  });

  it("survives a lone percent sign instead of throwing", () => {
    expect(() => slugLookupCandidates("100%")).not.toThrow();
    expect(slugLookupCandidates("100%")).toContain("100%");
  });
});
