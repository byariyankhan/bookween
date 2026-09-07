import { describe, expect, it } from "vitest";
import {
  addSeenLanguage,
  ALL_LANGUAGES,
  composeByLanguage,
  languagesForCountry,
  parseSeenLanguages,
  resolveVisitorLanguages,
  SECONDARY_LANGUAGE_CAP_PER_PAGE,
  SEEN_LANGUAGE_MEMORY,
} from "./visitor-language";

describe("resolveVisitorLanguages", () => {
  it("takes an explicit choice literally and caps nothing", () => {
    // Someone who ticked English asked for English. Throttling it would be
    // overriding the answer we asked them for.
    const result = resolveVisitorLanguages({ chosen: ["bengali", "english"] });
    expect(result).toEqual({ primary: ["bengali", "english"], secondary: [], source: "chosen" });
  });

  it("puts what they READ above every guess", () => {
    // The diaspora case: a Bengali reader in Saudi Arabia. Country says
    // Arabic, the browser says English, but they have read Bengali.
    const result = resolveVisitorLanguages({
      read: ["bengali"],
      acceptLanguage: "en-US,en;q=0.9",
      countryCode: "SA",
    });
    expect(result?.primary).toEqual(["bengali"]);
    expect(result?.secondary).toEqual(["english"]);
    expect(result?.source).toBe("read");
  });

  it("puts what they READ above even a confident browser setting", () => {
    // Same reader, phone actually set to Arabic. A device language is still
    // a setting; reading a Bengali article is evidence. If this ever ranks
    // below the browser, the whole ordering is decorative.
    const result = resolveVisitorLanguages({
      read: ["bengali"],
      acceptLanguage: "ar-SA,ar;q=0.9",
      countryCode: "SA",
    });
    expect(result?.primary).toEqual(["bengali"]);
    expect(result?.source).toBe("read");
  });

  it("trusts a NON-English browser language over the country", () => {
    // A phone set to Bengali is a deliberate act.
    const result = resolveVisitorLanguages({ acceptLanguage: "bn-BD,bn;q=0.9", countryCode: "SA" });
    expect(result?.primary).toEqual(["bengali"]);
    expect(result?.source).toBe("browser");
  });

  it("distrusts an English-only browser language and prefers the country", () => {
    // The Android default in Bangladesh is en-US, so an English header is
    // close to no information. This is the case that makes the whole
    // ordering worth having.
    const result = resolveVisitorLanguages({ acceptLanguage: "en-US,en;q=0.9", countryCode: "BD" });
    expect(result?.primary).toEqual(["bengali"]);
    expect(result?.secondary).toEqual(["english"]);
    expect(result?.source).toBe("country");
  });

  it("falls back to an English browser hint when the country is unknown", () => {
    const result = resolveVisitorLanguages({ acceptLanguage: "en-GB,en;q=0.9", countryCode: null });
    expect(result?.primary).toEqual(["english"]);
    expect(result?.secondary).toEqual([]);
    expect(result?.source).toBe("browser");
  });

  it("returns null rather than inventing a guess", () => {
    expect(resolveVisitorLanguages({})).toBeNull();
    expect(resolveVisitorLanguages({ acceptLanguage: "xx-YY", countryCode: "ZZ" })).toBeNull();
  });

  it("never lists English twice when it is already primary", () => {
    const result = resolveVisitorLanguages({ countryCode: "US" });
    expect(result?.primary).toEqual(["english"]);
    expect(result?.secondary).toEqual([]);
  });

  it("lets a visitor turn every inference off", () => {
    // "Show me everything" has to beat the signals, not be one of them —
    // otherwise the button does nothing for the reader whose browser and
    // country both say something confident.
    const result = resolveVisitorLanguages({
      chosen: [ALL_LANGUAGES],
      read: ["bengali"],
      acceptLanguage: "bn-BD,bn;q=0.9",
      countryCode: "BD",
    });
    expect(result).toEqual({ primary: [], secondary: [], source: "all" });
  });

  it("leaves a feed alone when the visitor asked for everything", () => {
    // Empty primary AND empty secondary must mean "no preference", not
    // "prefer nothing" — a bug here empties the guest home page.
    const all = resolveVisitorLanguages({ chosen: [ALL_LANGUAGES] })!;
    const items = [
      { id: 1, language: "english" },
      { id: 2, language: "bengali" },
      { id: 3, language: "english" },
      { id: 4, language: "hindi" },
    ];
    const composed = composeByLanguage(items, (p) => p.language, all, { pageSize: 2 });
    expect(composed.map((p) => p.id)).toEqual([1, 2, 3, 4]);
  });

  it("ignores values that are not real language ids", () => {
    expect(resolveVisitorLanguages({ chosen: ["klingon", "'; drop table post; --"] })).toBeNull();
  });

  it("maps a genuinely multilingual country to more than one language", () => {
    expect(languagesForCountry("IN")).toEqual(["hindi", "bengali"]);
    expect(languagesForCountry("bd")).toEqual(["bengali"]);
    expect(languagesForCountry("ZZ")).toEqual([]);
    expect(languagesForCountry(null)).toEqual([]);
  });
});

describe("composeByLanguage", () => {
  const languages = { primary: ["bengali"], secondary: ["english"], source: "country" } as const;
  const post = (id: number, language: string) => ({ id, language });

  it("caps the secondary language per page instead of trusting the score", () => {
    // Every English article outscores every Bengali one. Without a cap the
    // whole first page is English — which is exactly what the ×1.25 boost
    // this replaces allowed.
    const items = [
      ...Array.from({ length: 8 }, (_, i) => post(i, "english")),
      ...Array.from({ length: 8 }, (_, i) => post(100 + i, "bengali")),
    ];
    const composed = composeByLanguage(items, (p) => p.language, languages, { pageSize: 6 });
    const firstPage = composed.slice(0, 6);
    expect(firstPage.filter((p) => p.language === "english")).toHaveLength(
      SECONDARY_LANGUAGE_CAP_PER_PAGE,
    );
    expect(firstPage.filter((p) => p.language === "bengali")).toHaveLength(
      6 - SECONDARY_LANGUAGE_CAP_PER_PAGE,
    );
  });

  it("keeps score order within what it keeps — it decides the mix, not the ranking", () => {
    const items = [post(1, "bengali"), post(2, "english"), post(3, "bengali"), post(4, "bengali")];
    const composed = composeByLanguage(items, (p) => p.language, languages, { pageSize: 10 });
    expect(composed.map((p) => p.id)).toEqual([1, 2, 3, 4]);
  });

  it("drops nothing — held-back items are appended, secondary first", () => {
    const items = [
      ...Array.from({ length: 5 }, (_, i) => post(i, "english")),
      post(50, "hindi"),
      post(60, "bengali"),
    ];
    const composed = composeByLanguage(items, (p) => p.language, languages, {
      pageSize: 10,
      secondaryCap: 2,
    });
    expect(composed).toHaveLength(items.length);
    // The two allowed English, then Bengali, then the held English, then Hindi.
    expect(composed.map((p) => p.language)).toEqual([
      "english", "english", "bengali", "english", "english", "english", "hindi",
    ]);
  });

  it("still fills a page when the primary language has no content at all", () => {
    // A Hindi visitor on an archive with none. They should get English (their
    // secondary) before Bengali, and a full page either way — never an empty
    // feed because we were strict about a language nobody has written in.
    const hindi = { primary: ["hindi"], secondary: ["english"], source: "country" } as const;
    const items = [
      ...Array.from({ length: 4 }, (_, i) => post(i, "english")),
      ...Array.from({ length: 4 }, (_, i) => post(100 + i, "bengali")),
    ];
    const composed = composeByLanguage(items, (p) => p.language, hindi, { pageSize: 6 });
    expect(composed).toHaveLength(8);
    expect(composed.slice(0, 4).every((p) => p.language === "english")).toBe(true);
  });

  it("gives page two the same mix as page one", () => {
    // The cap resets per page rather than being spent entirely at the top.
    const items = Array.from({ length: 24 }, (_, i) =>
      post(i, i % 2 === 0 ? "english" : "bengali"),
    );
    const composed = composeByLanguage(items, (p) => p.language, languages, { pageSize: 6 });
    for (const page of [composed.slice(0, 6), composed.slice(6, 12)]) {
      // Exactly the cap, not merely at most it: "at most" is also satisfied
      // by a page two with no English at all, which is the bug.
      expect(page.filter((p) => p.language === "english")).toHaveLength(
        SECONDARY_LANGUAGE_CAP_PER_PAGE,
      );
    }
  });

  it("treats a missing language as neither primary nor secondary", () => {
    const items = [post(1, "bengali"), { id: 2, language: null }];
    const composed = composeByLanguage(items, (p) => p.language, languages, { pageSize: 10 });
    expect(composed.map((p) => p.id)).toEqual([1, 2]);
  });
});

describe("the read-languages cookie", () => {
  it("remembers newest first, without duplicates", () => {
    expect(addSeenLanguage("bengali", "english")).toBe("english,bengali");
    expect(addSeenLanguage("english,bengali", "bengali")).toBe("bengali,english");
  });

  it("refuses anything that is not a real language id", () => {
    expect(addSeenLanguage("bengali", "klingon")).toBeNull();
    expect(addSeenLanguage("bengali", null)).toBeNull();
    expect(parseSeenLanguages("bengali,klingon,english")).toEqual(["bengali", "english"]);
    expect(parseSeenLanguages(null)).toEqual([]);
  });

  it("is bounded, so the cookie cannot grow without limit", () => {
    // Every language we publish in, which is more than the memory, so the
    // limit is actually exercised rather than merely never reached.
    const everyLanguage = [
      "bengali", "english", "hindi", "arabic", "spanish", "french", "german",
      "japanese", "korean", "portuguese", "turkish", "italian", "russian",
      "chinese", "thai", "indonesian",
    ];
    expect(everyLanguage.length).toBeGreaterThan(SEEN_LANGUAGE_MEMORY);

    let value: string | null = "";
    for (const id of everyLanguage) value = addSeenLanguage(value, id);

    // The stored string itself is bounded, not just what we read back out —
    // a cookie is sent on every request, so the truncation has to happen on
    // the way in.
    expect(value?.split(",")).toHaveLength(SEEN_LANGUAGE_MEMORY);
    expect(parseSeenLanguages(value)).toHaveLength(SEEN_LANGUAGE_MEMORY);
    // Newest first: the most recent reads survive, the oldest fall off.
    expect(parseSeenLanguages(value)[0]).toBe("indonesian");
    expect(parseSeenLanguages(value)).not.toContain("bengali");
  });
});
