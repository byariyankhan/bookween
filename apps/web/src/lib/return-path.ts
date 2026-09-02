// A `?next=` the membership flow carries from wherever the reader pressed
// Join, so that after paying they land back in the article they were
// reading rather than on a profile they did not ask for.
//
// Never trusted as given: a redirect target that arrives in a URL is an
// open-redirect waiting to happen, and `//evil.example` is a protocol-
// relative URL that a naive "starts with /" check waves straight through.
// One leading slash, not two, no backslash, and no scheme.
export function safeReturnPath(value: string | undefined | null): string | null {
  if (typeof value !== "string" || value === "") return null;
  if (!value.startsWith("/")) return null;
  if (value.startsWith("//") || value.startsWith("/\\")) return null;
  if (value.includes("\\")) return null;
  return value;
}

// Appends it to a membership-flow URL, so each step hands the next one the
// same destination without every page having to remember the query name.
export function withReturnPath(href: string, next: string | null): string {
  return next ? `${href}?next=${encodeURIComponent(next)}` : href;
}
