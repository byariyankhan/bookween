// Which languages a signed-OUT visitor should be shown, and in what mix.
//
// The problem this solves, in the founder's words: show a Bengali reader
// only English and the site is useless to them; show a bilingual reader only
// Bengali and it is poorer than it should be. Both halves matter, so the
// answer is never one language and never an even split.
//
// Measured against production before the numbers below were chosen
// (2026-09-07): 11 published articles in Bengali to 4 in English, and of the
// readers who have picked languages at all, MOST picked two. English is a
// real second language here, not a token — and bilingualism is the common
// case, not the edge case.
//
// Everything here is pure so it can be tested without a database or a
// request. The server side (reading cookies and headers) lives in
// server/visitor-language.ts.

import {
  isLanguageId,
  languageIdsFromAcceptLanguage,
  type LanguageId,
} from "@/lib/languages";

/**
 * The standing second language, alongside whatever is local. This is the
 * founder's rule and it is a real one: English is the only language on the
 * list that a reader of any other one might plausibly also read.
 */
export const SECOND_LANGUAGE: LanguageId = "english";

/**
 * At most this many cards per page in the SECONDARY language.
 *
 * Deliberately a cap on page composition, not a score boost. The boost this
 * replaces was ×1.25, which the reach score routinely swamped — a popular
 * English article outscores a good Bengali one by more than 25% without
 * trying, so the intent never survived contact with the ranking. A cap is
 * the same mechanism the feed already uses for authors and categories
 * (AUTHOR_CAP_PER_PAGE, CATEGORY_CAP_PER_PAGE): it decides an outcome
 * instead of nudging one.
 *
 * 3 of a 24-card page — a quarter of the visible first screen — is a
 * deliberate minority. Bookween is long-form: reading a 2,000-word essay in
 * a second language is a far higher bar than reading an interface in it, so
 * an even split would leave most readers with half a feed they will not
 * actually read. Activity moves it from there; this is only the opening
 * position, and only for someone who has told us nothing.
 */
export const SECONDARY_LANGUAGE_CAP_PER_PAGE = 3;

/** How many articles' languages the "what have they actually read" cookie remembers. */
export const SEEN_LANGUAGE_MEMORY = 12;

/**
 * Country → the language(s) most likely readable there.
 *
 * A weak prior, used only when nothing better is known, and never a filter.
 * Country is not language: a country can have several, and a person can be
 * anywhere. That second point matters more here than usual — a large part of
 * the Bengali-reading world lives in the Gulf, Malaysia, the UK and the US,
 * and geolocating them would hand exactly the wrong language to the readers
 * most likely to want Bengali. That is why anything they actually READ
 * outranks this, and why the chooser exists.
 *
 * Genuinely multilingual countries map to more than one rather than a
 * plurality guess.
 */
const COUNTRY_LANGUAGES: Record<string, LanguageId[]> = {
  BD: ["bengali"],
  IN: ["hindi", "bengali"],
  US: ["english"], GB: ["english"], CA: ["english"], AU: ["english"],
  NZ: ["english"], IE: ["english"], ZA: ["english"], NG: ["english"],
  KE: ["english"], GH: ["english"], PH: ["english"], SG: ["english"],
  MY: ["english"],
  SA: ["arabic"], AE: ["arabic"], QA: ["arabic"], KW: ["arabic"],
  OM: ["arabic"], BH: ["arabic"], EG: ["arabic"], JO: ["arabic"],
  IQ: ["arabic"], SY: ["arabic"], LB: ["arabic"], YE: ["arabic"],
  SD: ["arabic"], LY: ["arabic"], TN: ["arabic"], DZ: ["arabic"],
  MA: ["arabic"],
  ES: ["spanish"], MX: ["spanish"], AR: ["spanish"], CO: ["spanish"],
  CL: ["spanish"], PE: ["spanish"], VE: ["spanish"],
  FR: ["french"], DE: ["german"], AT: ["german"],
  JP: ["japanese"], KR: ["korean"],
  BR: ["portuguese"], PT: ["portuguese"],
  TR: ["turkish"], IT: ["italian"],
  RU: ["russian"], BY: ["russian"], KZ: ["russian"],
  CN: ["chinese"], TW: ["chinese"], HK: ["chinese"],
  TH: ["thai"], ID: ["indonesian"],
};

export function languagesForCountry(code: string | null | undefined): LanguageId[] {
  if (!code) return [];
  return COUNTRY_LANGUAGES[code.trim().toUpperCase()] ?? [];
}

/**
 * The cookie value that means "stop narrowing, show me everything". Not a
 * language id, so it can never collide with one.
 */
export const ALL_LANGUAGES = "all";

/** Where a visitor's language mix came from — surfaced so the UI can be honest about it. */
export type VisitorLanguageSource = "all" | "chosen" | "read" | "browser" | "country";

export type VisitorLanguages = {
  /** Shown without limit. */
  primary: LanguageId[];
  /** Shown, but capped per page so it cannot crowd out the primary. */
  secondary: LanguageId[];
  source: VisitorLanguageSource;
};

function withSecondLanguage(
  primary: LanguageId[],
  source: VisitorLanguageSource,
): VisitorLanguages {
  const unique = [...new Set(primary)];
  return {
    primary: unique,
    secondary: unique.includes(SECOND_LANGUAGE) ? [] : [SECOND_LANGUAGE],
    source,
  };
}

/**
 * Decide what a signed-out visitor should see, strongest signal first.
 *
 *  1. What they CHOSE. Always wins, and is never capped — someone who ticked
 *     English asked for English, so throttling it would be overriding them.
 *     ALL_LANGUAGES is a choice too, and the strongest one: it turns every
 *     inference below off, which is the point of offering it.
 *  2. What they have actually READ. The strongest inference available,
 *     because it is behaviour rather than a setting: arriving on a Bengali
 *     article and reading it is a demonstration, not a guess. This is also
 *     what rescues the diaspora reader whose IP says the wrong country.
 *  3. The browser's Accept-Language, but ONLY when it names something other
 *     than English. A phone set to Bengali is a deliberate act; a phone set
 *     to English usually just shipped that way — in Bangladesh the Android
 *     default is en-US, so an English header is close to no information at
 *     all. Trusting the non-English case and distrusting the English one is
 *     the whole difference between this signal being useful and misleading.
 *  4. The country the IP resolves to — the weakest prior, and the one most
 *     likely to be wrong for the people who need us most.
 *
 * Returns null when nothing is known, which means "no preference": the feed
 * then shows everything, unranked by language. A guess is never invented.
 */
export function resolveVisitorLanguages(input: {
  chosen?: string[] | null;
  read?: string[] | null;
  acceptLanguage?: string | null;
  countryCode?: string | null;
}): VisitorLanguages | null {
  // Both lists empty, which composeByLanguage already reads as "nothing to
  // prefer, nothing to cap" — the feed comes back in pure score order. No
  // special case is needed anywhere else; only the UI cares, so it can say
  // "all languages" rather than naming two.
  if (input.chosen?.includes(ALL_LANGUAGES)) {
    return { primary: [], secondary: [], source: "all" };
  }

  const chosen = (input.chosen ?? []).filter(isLanguageId);
  if (chosen.length > 0) {
    // Their own answer, taken literally: everything they picked is primary
    // and nothing is capped.
    return { primary: [...new Set(chosen)], secondary: [], source: "chosen" };
  }

  const read = (input.read ?? []).filter(isLanguageId);
  if (read.length > 0) return withSecondLanguage(read, "read");

  const browser = languageIdsFromAcceptLanguage(input.acceptLanguage ?? null);
  const browserNonEnglish = browser.filter((id) => id !== SECOND_LANGUAGE);
  if (browserNonEnglish.length > 0) return withSecondLanguage(browserNonEnglish, "browser");

  const country = languagesForCountry(input.countryCode);
  if (country.length > 0) return withSecondLanguage(country, "country");

  // Browser said English and nothing else is known — weak, but it is
  // something, and English is a language we publish in.
  if (browser.length > 0) return withSecondLanguage(browser, "browser");

  return null;
}

/**
 * Order a scored candidate list so the primary language leads, the secondary
 * appears but cannot take over, and the page is never left short.
 *
 * Score order is preserved among everything that is kept — this decides the
 * MIX, not the ranking. Anything held back is appended rather than dropped,
 * secondary-language items ahead of the rest, so a visitor whose primary
 * language has little or no content still gets a full page of the next best
 * thing instead of an empty one.
 *
 * The cap resets every `pageSize` items placed, so page two has the same mix
 * as page one rather than spending the whole allowance at the top — for as
 * long as the primary language has content to fill those pages with. Once it
 * runs out, the held-back items follow and later pages are mostly secondary.
 * That is the deliberate trade: a reader who scrolls past everything written
 * in their language gets more to read rather than an empty page.
 */
export function composeByLanguage<T>(
  items: readonly T[],
  languageOf: (item: T) => string | null | undefined,
  languages: { primary: readonly string[]; secondary: readonly string[] },
  { pageSize, secondaryCap = SECONDARY_LANGUAGE_CAP_PER_PAGE }: {
    pageSize: number;
    secondaryCap?: number;
  },
): T[] {
  const primary = new Set<string>(languages.primary);
  const secondary = new Set<string>(languages.secondary);

  const kept: T[] = [];
  const heldSecondary: T[] = [];
  const heldOther: T[] = [];
  let secondaryInBlock = 0;

  for (const item of items) {
    const language = languageOf(item) ?? "";
    if (primary.has(language)) {
      kept.push(item);
    } else if (secondary.has(language)) {
      if (secondaryInBlock >= secondaryCap) {
        heldSecondary.push(item);
        continue;
      }
      kept.push(item);
      secondaryInBlock += 1;
    } else {
      heldOther.push(item);
      continue;
    }
    if (kept.length % pageSize === 0) secondaryInBlock = 0;
  }

  return [...kept, ...heldSecondary, ...heldOther];
}

/**
 * The languages-actually-read cookie. Stored as a plain ordered list, newest
 * first, so the reader's current reading decides the feed rather than one
 * article they opened months ago.
 */
export function parseSeenLanguages(value: string | null | undefined): LanguageId[] {
  if (!value) return [];
  return [...new Set(value.split(",").map((part) => part.trim()))]
    .filter(isLanguageId)
    .slice(0, SEEN_LANGUAGE_MEMORY);
}

export function addSeenLanguage(
  value: string | null | undefined,
  language: string | null | undefined,
): string | null {
  if (!language || !isLanguageId(language)) return null;
  const next = [language, ...parseSeenLanguages(value).filter((id) => id !== language)];
  return next.slice(0, SEEN_LANGUAGE_MEMORY).join(",");
}
