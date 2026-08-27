// Single source of truth for the reading/writing language list, shared by
// the onboarding language picker and the real, persisted
// `profile.languages` field. Same shape as reading-interests.ts.
export const LANGUAGES = [
  { id: "bengali", label: "বাংলা (Bengali)" },
  { id: "english", label: "English" },
  { id: "hindi", label: "हिन्दी (Hindi)" },
  { id: "arabic", label: "(Arabic) العربية" },
  { id: "spanish", label: "Español (Spanish)" },
  { id: "french", label: "Français (French)" },
  { id: "german", label: "Deutsch (German)" },
  { id: "japanese", label: "日本語 (Japanese)" },
  { id: "korean", label: "한국어 (Korean)" },
  { id: "portuguese", label: "Português (Portuguese)" },
  { id: "turkish", label: "Türkçe (Turkish)" },
  { id: "italian", label: "Italiano (Italian)" },
  { id: "russian", label: "Русский (Russian)" },
  { id: "chinese", label: "中文 (Chinese)" },
  { id: "thai", label: "ไทย (Thai)" },
  { id: "indonesian", label: "Bahasa Indonesia" },
] as const;

export type LanguageId = (typeof LANGUAGES)[number]["id"];

export function isLanguageId(value: string): value is LanguageId {
  return LANGUAGES.some((language) => language.id === value);
}

// Browser Accept-Language → our language ids (Reach Engine §06). Used ONLY
// as a soft ranking boost for anonymous visitors — a browser locale is a
// device setting, not a declaration of what someone can read, so it never
// filters anything out. Signed-in readers' own explicit choice is the one
// hard filter.
const ISO_TO_LANGUAGE_ID: Record<string, LanguageId> = {
  bn: "bengali",
  en: "english",
  hi: "hindi",
  ar: "arabic",
  es: "spanish",
  fr: "french",
  de: "german",
  ja: "japanese",
  ko: "korean",
  pt: "portuguese",
  tr: "turkish",
  it: "italian",
  ru: "russian",
  zh: "chinese",
  th: "thai",
  id: "indonesian",
};

// Our language ids are for our own UI. The web wants BCP-47 tags — `bn`, not
// "bengali" — in `lang` attributes, in schema.org `inLanguage`, and in feeds.
// Derived by inverting the map above rather than typed out a second time, so
// a language added to one is never missing from the other.
const LANGUAGE_TAGS = Object.fromEntries(
  Object.entries(ISO_TO_LANGUAGE_ID).map(([iso, id]) => [id, iso]),
) as Record<LanguageId, string>;

export function languageTagFor(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  return LANGUAGE_TAGS[id as LanguageId];
}

// Arabic is the only right-to-left language on the list today. Without this
// an Arabic article renders left-to-right: punctuation lands on the wrong
// side and the text reads as broken to anyone who reads Arabic.
const RTL_LANGUAGES = new Set<string>(["arabic"]);

export function textDirectionFor(id: string | null | undefined): "rtl" | undefined {
  return id && RTL_LANGUAGES.has(id) ? "rtl" : undefined;
}

export function languageIdsFromAcceptLanguage(header: string | null): LanguageId[] {
  if (!header) return [];
  const ids = new Set<LanguageId>();
  for (const part of header.split(",")) {
    const iso = part.trim().split(";")[0].split("-")[0].toLowerCase();
    const id = ISO_TO_LANGUAGE_ID[iso];
    if (id) ids.add(id);
  }
  return [...ids];
}
