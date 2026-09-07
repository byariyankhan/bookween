// The request-reading half of the signed-out language decision. The rules
// themselves are pure and tested in `@/lib/visitor-language`; this file only
// finds the four inputs they need and writes the two cookies back.

import { cookies, headers } from "next/headers";
import {
  ALL_LANGUAGES,
  addSeenLanguage,
  parseSeenLanguages,
  resolveVisitorLanguages,
  type VisitorLanguages,
} from "@/lib/visitor-language";
import { isLanguageId } from "@/lib/languages";

/** What the visitor picked in the feed's language bar, or ALL_LANGUAGES. */
export const LANGUAGE_CHOICE_COOKIE = "bw_lang";
/** The languages of the articles they have actually opened, newest first. */
export const SEEN_LANGUAGES_COOKIE = "bw_seen";

// Half a year. Long enough that a returning reader is recognised, short
// enough that a device passed on to someone else eventually forgets.
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

// httpOnly even though neither value is a secret: nothing in the browser
// needs to read them, and a cookie no script can touch is one less thing an
// injected script can rewrite to steer someone's feed.
const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: process.env.NODE_ENV === "production",
  maxAge: COOKIE_MAX_AGE_SECONDS,
} as const;

function parseChoice(value: string | undefined): string[] {
  if (!value) return [];
  if (value === ALL_LANGUAGES) return [ALL_LANGUAGES];
  return value.split(",").map((part) => part.trim()).filter(isLanguageId);
}

/**
 * The visitor's language mix for THIS request, or null when nothing is known
 * and the feed should simply not narrow.
 *
 * Country comes from `CF-IPCountry`, which Cloudflare sets on every request
 * it proxies — we never look at the IP ourselves, so no geo database, no
 * third-party lookup, and nothing about the visitor is stored server-side.
 * Absent (a direct hit that bypassed Cloudflare, or local development) it is
 * simply one signal fewer, which the rules already handle.
 */
export async function visitorLanguagesForRequest(): Promise<VisitorLanguages | null> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return resolveVisitorLanguages({
    chosen: parseChoice(cookieStore.get(LANGUAGE_CHOICE_COOKIE)?.value),
    read: parseSeenLanguages(cookieStore.get(SEEN_LANGUAGES_COOKIE)?.value),
    acceptLanguage: headerList.get("accept-language"),
    countryCode: headerList.get("cf-ipcountry"),
  });
}

/**
 * Record that this visitor opened an article in `language`.
 *
 * Called from the view endpoint, which already has the post in hand, so this
 * costs no extra query. Returns silently when the language is missing or
 * unrecognised rather than writing a cookie we would refuse to read back.
 */
export async function rememberSeenLanguage(language: string | null | undefined) {
  const cookieStore = await cookies();
  const next = addSeenLanguage(cookieStore.get(SEEN_LANGUAGES_COOKIE)?.value, language);
  if (!next) return;
  cookieStore.set(SEEN_LANGUAGES_COOKIE, next, COOKIE_OPTIONS);
}

/**
 * Store an explicit choice from the language bar. `languages` is either a
 * list of real language ids or the single value ALL_LANGUAGES; anything else
 * is rejected by the caller, which is why this takes an already-validated
 * list.
 */
export async function setLanguageChoice(languages: string[]) {
  const cookieStore = await cookies();
  cookieStore.set(LANGUAGE_CHOICE_COOKIE, languages.join(","), COOKIE_OPTIONS);
}

/** Validate a language choice submitted from the browser. Null = reject. */
export function parseLanguageChoice(value: unknown): string[] | null {
  if (value === ALL_LANGUAGES) return [ALL_LANGUAGES];
  if (!Array.isArray(value)) return null;
  const ids = value.filter((item): item is string => typeof item === "string").filter(isLanguageId);
  return ids.length > 0 ? [...new Set(ids)] : null;
}
