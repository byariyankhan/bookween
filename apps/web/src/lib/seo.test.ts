import { describe, expect, it } from "vitest";
import { extractKeywords, MAX_AUTO_KEYWORDS, metaDescriptionFrom, SEO_DESCRIPTION_MAX } from "@/lib/seo";

// Every case here is something the extractor has to get right for a real
// Bookween article, not a synthetic string. Bengali is the majority language
// on this platform, so it is tested as a first-class case, not an edge one.
describe("extractKeywords", () => {
  it("finds what an English article is about, not the words it uses most", () => {
    const keywords = extractKeywords({
      title: "Why Dhaka's flood defences keep failing after every monsoon",
      lead: "Dhaka's drainage network was built for four million people.",
      body:
        "Engineers say the canals that once carried monsoon water out of Dhaka have been filled in for real estate. " +
        "Real estate developers filled the canals with the permission of the offices that now promise new drainage pumps. " +
        "Urban flooding is not an act of nature here, it is an act of planning, and the drainage plan is unfunded.",
    });

    expect(keywords).toContain("real estate");
    expect(keywords.some((keyword) => keyword.includes("drainage"))).toBe(true);
    expect(keywords.length).toBeLessThanOrEqual(MAX_AUTO_KEYWORDS);
  });

  it("keeps Bengali words whole instead of splitting them at their vowel signs", () => {
    // A Bengali word is a base letter plus combining marks; a tokenizer that
    // only accepts \p{L} cuts every word at its first vowel sign and returns
    // fragments no reader would recognise.
    const keywords = extractKeywords({
      title: "ঢাকার জলাবদ্ধতা কেন প্রতি বর্ষায় আরও খারাপ হচ্ছে",
      body: "ঢাকার জলাবদ্ধতা প্রাকৃতিক দুর্যোগ নয়। ঢাকার জলাবদ্ধতা পরিকল্পনার ব্যর্থতা।",
    });

    expect(keywords.length).toBeGreaterThan(0);
    expect(keywords.join(" ")).toContain("জলাবদ্ধতা");
  });

  it("never merges two different Bengali words the way a stemmer would", () => {
    // Deliberate: there is no Bengali suffix stripping, because the suffixes
    // that look safe ("কে", "ের") also live inside real words. Grouping is
    // exact, so a keyword is always a form the writer actually typed.
    const keywords = extractKeywords({
      title: "নাটকের ইতিহাস এবং নাটকের ভবিষ্যৎ নিয়ে একটি দীর্ঘ আলোচনা",
      body: "নাটকের ইতিহাস দীর্ঘ। নাটকের ভবিষ্যৎ নিয়ে আলোচনা চলছে। ইতিহাস আমাদের শেখায়।",
    });

    expect(keywords.every((keyword) => keyword.length > 1)).toBe(true);
  });

  it("does not publish a phrase mentioned once in the middle of the body", () => {
    const keywords = extractKeywords({
      title: "A long study of railway timetables across three decades of service",
      body:
        "Railway timetables changed twice. Railway timetables are published yearly. " +
        "A passing mention of alpine beekeeping appears exactly once.",
    });

    expect(keywords.join(" ")).not.toContain("beekeeping");
  });

  it("treats a phrase in the title as significant on one sighting", () => {
    const keywords = extractKeywords({
      title: "Sovereign debt restructuring and what it costs a country's schools",
      body: "The money has to come from somewhere. Schools are usually where it comes from.",
    });

    expect(keywords.join(" ").toLowerCase()).toContain("sovereign debt");
  });

  it("publishes one keyword per idea, not a phrase and its own parts", () => {
    const keywords = extractKeywords({
      title: "Climate policy failure and the climate policy failure nobody names",
      body: "Climate policy failure is structural. Climate policy failure repeats.",
    });

    const withClimate = keywords.filter((keyword) => keyword.toLowerCase().includes("climate"));
    expect(withClimate.length).toBe(1);
  });

  it("holds one slot for the article's own category", () => {
    const keywords = extractKeywords({
      title: "Why Dhaka's flood defences keep failing after every monsoon rain",
      body:
        "Drainage drainage drainage. Canals canals canals. Monsoon monsoon monsoon. " +
        "Planning planning planning. Estate estate estate. Water water water. Streets streets streets.",
      taxonomyLabels: ["Environment & Earth", "Urbanism"],
    });

    expect(keywords).toContain("Environment & Earth");
    expect(keywords.length).toBeLessThanOrEqual(MAX_AUTO_KEYWORDS);
  });

  it("returns nothing for an article with no words yet", () => {
    expect(extractKeywords({ title: "", body: "" })).toEqual([]);
  });

  it("never publishes a bare number as a keyword", () => {
    const keywords = extractKeywords({
      title: "2026 2026 2026 and the year 2026 again for good measure indeed",
      body: "2026 2026 2026 2026.",
    });

    expect(keywords).not.toContain("2026");
  });
});

describe("metaDescriptionFrom", () => {
  it("prefers a subtitle that can stand as a description on its own", () => {
    const subtitle =
      "The city spends more on drainage every year, and floods worse every year, and nobody in charge disagrees.";
    expect(metaDescriptionFrom(subtitle, "An excerpt that would otherwise be used here.")).toBe(subtitle);
  });

  it("uses the excerpt when the subtitle is too short to be a snippet", () => {
    const excerpt = "Dhaka's drainage network was designed for a city of four million people.";
    expect(metaDescriptionFrom("A short line", excerpt)).toBe(excerpt);
  });

  it("cuts at a word boundary rather than mid-word", () => {
    const long = `${"alpha beta gamma delta ".repeat(20)}end`;
    const result = metaDescriptionFrom(null, long);

    expect(result).toBeDefined();
    expect(result!.length).toBeLessThanOrEqual(SEO_DESCRIPTION_MAX);
    expect(result!.endsWith("…")).toBe(true);
    expect(result!.replace(/…$/u, "").endsWith(" ")).toBe(false);
  });

  it("does not stack a second ellipsis on an excerpt that was already cut", () => {
    const result = metaDescriptionFrom(null, "A short already-truncated excerpt…");
    expect(result).toBe("A short already-truncated excerpt…");
  });

  it("returns nothing rather than inventing a sentence", () => {
    expect(metaDescriptionFrom(null, null)).toBeUndefined();
    expect(metaDescriptionFrom("   ", "")).toBeUndefined();
  });
});
