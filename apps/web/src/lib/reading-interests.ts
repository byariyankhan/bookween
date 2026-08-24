// Single source of truth for the reading-interest/genre topic list, shared
// by the onboarding interests picker (still `localStorage`-only — see
// interests-form.tsx's own follow-up note) and the real, persisted profile
// interests field (Settings + the Reader profile's interest chips).
export const READING_INTERESTS = [
  "Fiction",
  "Non-Fiction",
  "Poetry",
  "Science Fiction",
  "Fantasy",
  "Mystery",
  "Thriller",
  "Romance",
  "Horror",
  "Biography",
  "History",
  "Philosophy",
  "Psychology",
  "Science",
  "Technology",
  "Travel",
  "Food & Culture",
  "Self-Help",
  "Business",
  "Politics",
  "Art & Design",
  "Music",
  "Film & TV",
  "Health & Wellness",
  "Environment",
  "Education",
  "Spirituality",
  "Sports",
  "Humor",
  "True Crime",
] as const;

export type ReadingInterest = (typeof READING_INTERESTS)[number];

// Matches the Reader profile design's fixed two-row chip layout.
export const MAX_PROFILE_INTERESTS = 6;

export function isReadingInterest(value: string): value is ReadingInterest {
  return (READING_INTERESTS as readonly string[]).includes(value);
}
