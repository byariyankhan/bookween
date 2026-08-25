import { LEGACY_INTEREST_TO_TOPIC, TOPIC_TAGS, isTopicSlug, topicLabel } from "@/lib/taxonomy";

// Reader interests now live on the canonical taxonomy (src/lib/taxonomy.ts):
// profile.interests stores TOPIC SLUGS (stable ids — never display labels),
// the same slugs articles carry in post.topicTags, which is what makes
// feed personalization a direct slug-to-slug match. This module stays as
// the interests-picker view over that taxonomy.

// Every canonical topic is pickable as an interest.
export const READING_INTEREST_OPTIONS = TOPIC_TAGS.map((tag) => ({
  slug: tag.slug,
  label: tag.label,
}));

// Back-compat: the old exported list of labels (a few older call sites
// only need something to render). Prefer READING_INTEREST_OPTIONS.
export const READING_INTERESTS = READING_INTEREST_OPTIONS.map((option) => option.label);

export type ReadingInterest = string;

export const MAX_PROFILE_INTERESTS = 6;

// Valid stored value = a canonical topic slug. Old display labels are
// accepted and normalized (defensive — 0049 migrated stored rows, but an
// in-flight client could still submit a label).
export function normalizeInterest(value: string): string | null {
  if (isTopicSlug(value)) return value;
  return LEGACY_INTEREST_TO_TOPIC[value] ?? null;
}

export function isReadingInterest(value: string): boolean {
  return normalizeInterest(value) !== null;
}

// Display label for a stored slug (falls back to the raw value so an
// unknown legacy string degrades to visible text, never a crash).
export function interestLabel(slug: string): string {
  return topicLabel(slug);
}
