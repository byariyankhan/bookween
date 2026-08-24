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
