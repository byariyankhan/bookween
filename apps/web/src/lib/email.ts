// Reduces an email to the form that actually determines which inbox it
// reaches — so "test.user+anything@gmail.com" and "testuser@gmail.com" are
// recognized as the same real mailbox even though they're different literal
// strings. Gmail (and Googlemail) specifically ignores dots in the local
// part; nearly every modern provider (Gmail included) treats a "+" as the
// start of a discardable sub-address. Only used to check for an existing
// account with the same real inbox — never to rewrite what's stored, so a
// user's actual typed/login email is untouched.
export function canonicalizeEmail(email: string): string {
  const lower = email.trim().toLowerCase();
  const at = lower.lastIndexOf("@");
  if (at === -1) return lower;

  const localPart = lower.slice(0, at);
  const domain = lower.slice(at + 1);
  const withoutPlusSuffix = localPart.split("+")[0];
  const isGmail = domain === "gmail.com" || domain === "googlemail.com";
  const canonicalLocal = isGmail ? withoutPlusSuffix.replaceAll(".", "") : withoutPlusSuffix;

  return `${canonicalLocal}@${isGmail ? "gmail.com" : domain}`;
}
