// A person's name, in any script the audience actually writes in.
//
// Extracted from auth-form.tsx because the pattern that lived there was
// wrong in a way no reviewer would see and no type would catch: it was
// `\p{L}` alone, and NO Bengali name matches that. Every Bengali name carries
// at least one combining vowel sign — খান is খ + া + ন — and those are \p{M},
// not \p{L}. The sign-up form silently rejected "আরিয়ান", "খান", "রহিম" and
// every other name in the script this platform is built for, with the message
// "First name can only contain letters."
//
// The rest of the codebase already had this right — slugify.ts, seo.ts and
// migration 0020 all pair \p{L} with \p{M} and say why. This is the same
// pairing, in the one place that had missed it, now somewhere it can be
// tested.
//
// ZWNJ and ZWJ are admitted for the reason seo.ts admits them: inside a
// Bengali conjunct they are part of the word, and a name that needs one to
// render correctly is not a name to reject. They cannot stand alone as a
// name — the two-letter minimum below counts \p{L} only, so a string of
// invisible characters is not a name either.
const NAME_CHARACTER = "[\\p{L}\\p{M}‌‍]";

const NAME_PATTERN = new RegExp(
  `^${NAME_CHARACTER}+(?:[ '\\-]${NAME_CHARACTER}+)*$`,
  "u",
);

const MINIMUM_NAME_LETTERS = 2;

function letterCount(value: string) {
  return value.match(/\p{L}/gu)?.length ?? 0;
}

/** The message to show, or undefined when the name is fine. */
export function validatePersonName(value: string, label: "First name" | "Last name") {
  const trimmed = value.trim();

  if (!trimmed) {
    return `Enter your ${label.toLowerCase()}.`;
  }

  if (letterCount(trimmed) < MINIMUM_NAME_LETTERS) {
    return `${label} must be at least ${MINIMUM_NAME_LETTERS} letters.`;
  }

  if (!NAME_PATTERN.test(trimmed)) {
    return `${label} can only contain letters.`;
  }

  return undefined;
}
