// Absolute URLs into the public site, for surfaces that don't live on it —
// the admin dashboard runs on dashboard.bookween.com, and a profile link
// there must open the person's real bookween.com page, not the same path
// on the dashboard host. NEXT_PUBLIC_SITE_URL is baked at build time
// (https://bookween.com in production — see the Dockerfile build arg);
// `||` not `??` so an empty build-arg string also falls through.
export const PUBLIC_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export function publicProfileUrl(code: string): string {
  return `${PUBLIC_SITE_URL}/id/${code}`;
}
