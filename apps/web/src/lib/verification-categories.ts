// Single source of truth for the author-verification category options —
// matches the exact dropdown already shown in verify-author-application.tsx.
// Same shape as reading-interests.ts's READING_INTERESTS.
export const VERIFICATION_CATEGORIES = [
  "Writer",
  "Journalist",
  "Researcher",
  "Educator",
  "Artist",
  "Industry Expert",
] as const;

export type VerificationCategory = (typeof VERIFICATION_CATEGORIES)[number];

export function isVerificationCategory(value: string): value is VerificationCategory {
  return (VERIFICATION_CATEGORIES as readonly string[]).includes(value);
}
