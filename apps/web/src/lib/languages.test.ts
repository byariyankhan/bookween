import { describe, expect, it } from "vitest";
import { LANGUAGES, languageTagFor, textDirectionFor } from "./languages";

describe("language tags", () => {
  it("gives every language on the picker a BCP-47 tag", () => {
    // A language a writer can choose but that has no tag would silently
    // publish with no lang attribute and no inLanguage at all.
    for (const language of LANGUAGES) {
      expect(languageTagFor(language.id), language.id).toBeDefined();
    }
  });

  it("returns the tag, not our internal id", () => {
    expect(languageTagFor("bengali")).toBe("bn");
    expect(languageTagFor("english")).toBe("en");
    expect(languageTagFor("chinese")).toBe("zh");
  });

  it("has no answer for something that is not a language", () => {
    expect(languageTagFor("klingon")).toBeUndefined();
    expect(languageTagFor(null)).toBeUndefined();
    expect(languageTagFor("")).toBeUndefined();
  });

  it("marks Arabic right-to-left and nothing else", () => {
    expect(textDirectionFor("arabic")).toBe("rtl");
    for (const language of LANGUAGES) {
      if (language.id !== "arabic") expect(textDirectionFor(language.id), language.id).toBeUndefined();
    }
  });
});
