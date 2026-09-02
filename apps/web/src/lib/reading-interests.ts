import { primaryLabel, topicLabel } from "@/lib/taxonomy";

// Reader interests = the 14 PRIMARY CATEGORIES (founder's call: a hundred
// topic chips overwhelms a new reader; six of fourteen broad picks is a
// clear decision). Stored as primary slugs — matching still works
// directly because an article's match set is topicTags ∪ {primary}
// (taxonomy.ts articleMatchTags). The picker reads the live taxonomy
// (/api/taxonomy) and the server normalises submissions in
// server/taxonomy.ts normalizeInterests; this module only holds the cap
// and the display-label fallback.

export const MAX_PROFILE_INTERESTS = 6;

// Display label for a stored slug (primary first; topic label covers any
// not-yet-migrated older row; falls back to the raw value).
export function interestLabel(slug: string): string {
  return primaryLabel(slug) ?? topicLabel(slug);
}
