// Keeps any script's letters/digits (not just a-z0-9) plus combining marks
// (\p{M} — Bengali vowel signs and the virama that joins consonants into a
// conjunct both live in this category; dropping it silently corrupts real
// Bengali words instead of just leaving punctuation out). Everything else
// (spaces, punctuation) collapses to a single hyphen. A title with no
// Latin/Bengali/etc. letters or digits at all (e.g. only emoji) still
// produces an empty string — callers fall back to "untitled" for that case.
const MAX_SLUG_LENGTH = 80;

export function slugify(value: string) {
  const slug = value
    // Bengali (and some other scripts) can represent the same visible
    // character as either one precomposed codepoint or a base+combining-mark
    // sequence — normalizing to NFC first means the slug is always the same
    // bytes regardless of which form the title happened to be typed/pasted
    // in, so a later URL lookup for it can do a plain string match instead
    // of needing its own normalization-aware comparison.
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
    .replace(/^-|-$/g, "");

  if (slug.length <= MAX_SLUG_LENGTH) return slug;

  // Cut at the last hyphen inside the limit instead of mid-word.
  const truncated = slug.slice(0, MAX_SLUG_LENGTH);
  const lastHyphen = truncated.lastIndexOf("-");
  return (lastHyphen > 0 ? truncated.slice(0, lastHyphen) : truncated).replace(/-+$/, "");
}

// For a non-ASCII route param, Next.js has been observed handing
// `generateMetadata` and the page component differently-decoded copies of
// the same value for a single request — one still percent-encoded (literal
// "%E0%A6..." text), the other properly decoded. Rather than depend on
// which one a given call site got, a slug lookup should try both:
// `decodeURIComponent` is a no-op on a string that's already decoded
// (nothing left to unescape) and recovers the real value on one that isn't.
export function slugLookupCandidates(rawValue: string): string[] {
  const candidates = new Set([rawValue.normalize("NFC")]);
  try {
    candidates.add(decodeURIComponent(rawValue).normalize("NFC"));
  } catch {
    // Not actually percent-encoded (decodeURIComponent throws on a lone "%"
    // that isn't a valid escape) — the first candidate already covers it.
  }
  return [...candidates];
}
