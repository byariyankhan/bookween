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
