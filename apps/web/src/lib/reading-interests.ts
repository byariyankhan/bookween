import {
  LEGACY_INTEREST_TO_TOPIC,
  PRIMARY_CATEGORIES,
  isPrimarySlug,
  isTopicSlug,
  primaryLabel,
  topicLabel,
  TOPIC_TAGS,
} from "@/lib/taxonomy";

// Reader interests = the 14 PRIMARY CATEGORIES (founder's call: a hundred
// topic chips overwhelms a new reader; six of fourteen broad picks is a
// clear decision). Stored as primary slugs — matching still works
// directly because an article's match set is topicTags ∪ {primary}
// (taxonomy.ts articleMatchTags). Fine-grained topic-level personalization
// comes from reading HISTORY (post.topicTags of what they actually read),
// which needs no picker at all.

export const READING_INTEREST_OPTIONS = PRIMARY_CATEGORIES.map((category) => ({
  slug: category.slug,
  label: category.label,
}));

// Back-compat label list; prefer READING_INTEREST_OPTIONS.
export const READING_INTERESTS = READING_INTEREST_OPTIONS.map((option) => option.label);

export type ReadingInterest = string;

export const MAX_PROFILE_INTERESTS = 6;

const topicToPrimary = new Map(TOPIC_TAGS.map((tag) => [tag.slug, tag.primary]));

// Everything converges on a primary slug: primary slugs pass through,
// topic slugs (older stored rows / older clients) upgrade to their
// primary, and pre-taxonomy display labels resolve via their topic.
export function normalizeInterest(value: string): string | null {
  if (isPrimarySlug(value)) return value;
  if (isTopicSlug(value)) return topicToPrimary.get(value) ?? null;
  const legacyTopic = LEGACY_INTEREST_TO_TOPIC[value];
  if (legacyTopic) return topicToPrimary.get(legacyTopic) ?? null;
  return null;
}

export function isReadingInterest(value: string): boolean {
  return normalizeInterest(value) !== null;
}

// Display label for a stored slug (primary first; topic label covers any
// not-yet-migrated older row; falls back to the raw value).
export function interestLabel(slug: string): string {
  return primaryLabel(slug) ?? topicLabel(slug);
}
