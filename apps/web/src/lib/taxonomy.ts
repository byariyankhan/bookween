// The ONE canonical content taxonomy — founder's spec, 2026-08-25.
//
// Core architectural rule (founder's words): PRIMARY CATEGORIES are broad
// organizational buckets — used for broad organization, category pages,
// the feed's diversity caps, broad discovery and SEO hierarchy. The real
// strength of personalization, recommendations, related-content matching
// and reader-interest matching comes from TOPIC TAGS:
//
//     Reader Interests  ↕  Article Topic Tags
//
//   - every article has exactly ONE primary category;
//   - every article carries ~3–5 topic tags describing what it is
//     actually ABOUT (never the writer's profession/verification);
//   - reader interests store the SAME canonical topic slugs;
//   - matching is always slug-to-slug — never display-label strings, so
//     localized labels can change without breaking recommendations;
//   - the topic list is extensible: adding a row here is ALL it takes for
//     a new topic to participate everywhere (pickers, matching, related
//     content) — it can grow to hundreds or thousands of topics, and can
//     move to a DB table later without any matching-code change.

export type PrimaryCategory = { slug: string; label: string };
export type TopicTag = { slug: string; label: string; primary: string };

export const MAX_TOPIC_TAGS = 5;

// The founder's 10 primary categories (refined 2026-08-29 — the earlier 14
// carried four buckets that were forms or lifestyle labels rather than
// subjects: Geography & Places, People & Biography, Media & Entertainment
// and Food & Lifestyle. They are deactivated, not deleted; 0066 remaps the
// content that used them and their slugs survive as inert history).
export const PRIMARY_CATEGORIES: PrimaryCategory[] = [
  { slug: "society-culture", label: "Society & Culture" },
  { slug: "politics-governance", label: "Politics & Policy" },
  { slug: "business-economy", label: "Business & Economics" },
  { slug: "science-nature", label: "Science" },
  { slug: "technology", label: "Technology" },
  { slug: "health-psychology", label: "Health & Psychology" },
  { slug: "history", label: "History" },
  { slug: "religion-philosophy", label: "Philosophy & Religion" },
  { slug: "arts-literature", label: "Arts & Literature" },
  { slug: "environment-earth", label: "Environment & Climate" },
];

// Canonical topic tags — six to eight per category, deliberately. A topic
// is a SUBJECT, never a form (no "Biography", "Fiction" as buckets), never
// a synonym of its own parent, and never a bare identity word standing on
// its own. Slugs are permanent once published; the list is extensible from
// /admin/categories without a deploy.
export const TOPIC_TAGS: TopicTag[] = [
  // society-culture
  { slug: "education", label: "Education", primary: "society-culture" },
  { slug: "journalism", label: "Media & Journalism", primary: "society-culture" },
  { slug: "cities", label: "Cities & Urban Life", primary: "society-culture" },
  { slug: "relationships", label: "Family & Relationships", primary: "society-culture" },
  { slug: "inequality", label: "Inequality", primary: "society-culture" },
  { slug: "sports", label: "Sport", primary: "society-culture" },
  { slug: "travel", label: "Travel", primary: "society-culture" },
  { slug: "food", label: "Food", primary: "society-culture" },
  // politics-governance
  { slug: "elections", label: "Elections", primary: "politics-governance" },
  { slug: "public-policy", label: "Public Policy", primary: "politics-governance" },
  { slug: "laws", label: "Law & Justice", primary: "politics-governance" },
  { slug: "human-rights", label: "Human Rights", primary: "politics-governance" },
  { slug: "diplomacy", label: "Diplomacy", primary: "politics-governance" },
  { slug: "geopolitics", label: "Geopolitics", primary: "politics-governance" },
  // business-economy
  { slug: "economics", label: "Economics", primary: "business-economy" },
  { slug: "finance", label: "Finance", primary: "business-economy" },
  { slug: "investing", label: "Investing", primary: "business-economy" },
  { slug: "entrepreneurship", label: "Entrepreneurship", primary: "business-economy" },
  { slug: "management", label: "Management", primary: "business-economy" },
  { slug: "jobs", label: "Work & Careers", primary: "business-economy" },
  // science-nature
  { slug: "physics", label: "Physics", primary: "science-nature" },
  { slug: "chemistry", label: "Chemistry", primary: "science-nature" },
  { slug: "biology", label: "Biology", primary: "science-nature" },
  { slug: "astronomy", label: "Astronomy", primary: "science-nature" },
  { slug: "mathematics", label: "Mathematics", primary: "science-nature" },
  { slug: "evolution", label: "Evolution", primary: "science-nature" },
  // technology
  { slug: "ai", label: "Artificial Intelligence", primary: "technology" },
  { slug: "software-development", label: "Software Engineering", primary: "technology" },
  { slug: "engineering", label: "Engineering", primary: "technology" },
  { slug: "cybersecurity", label: "Cybersecurity", primary: "technology" },
  { slug: "internet", label: "Internet & Networks", primary: "technology" },
  { slug: "robotics", label: "Robotics", primary: "technology" },
  // health-psychology
  { slug: "medicine", label: "Medicine", primary: "health-psychology" },
  { slug: "public-health", label: "Public Health", primary: "health-psychology" },
  { slug: "mental-health", label: "Mental Health", primary: "health-psychology" },
  { slug: "psychology", label: "Psychology", primary: "health-psychology" },
  { slug: "nutrition", label: "Nutrition", primary: "health-psychology" },
  { slug: "fitness", label: "Fitness", primary: "health-psychology" },
  // history
  { slug: "ancient-history", label: "Ancient History", primary: "history" },
  { slug: "civilizations", label: "Civilizations", primary: "history" },
  { slug: "empires", label: "Empires", primary: "history" },
  { slug: "wars", label: "War & Conflict", primary: "history" },
  { slug: "colonialism", label: "Colonialism", primary: "history" },
  { slug: "biography", label: "Biography", primary: "history" },
  // religion-philosophy
  { slug: "philosophy", label: "Philosophy", primary: "religion-philosophy" },
  { slug: "ethics", label: "Ethics", primary: "religion-philosophy" },
  { slug: "theology", label: "Theology", primary: "religion-philosophy" },
  { slug: "islam", label: "Islam", primary: "religion-philosophy" },
  { slug: "christianity", label: "Christianity", primary: "religion-philosophy" },
  { slug: "hinduism", label: "Hinduism", primary: "religion-philosophy" },
  { slug: "buddhism", label: "Buddhism", primary: "religion-philosophy" },
  // arts-literature
  { slug: "literature", label: "Literature", primary: "arts-literature" },
  { slug: "poetry", label: "Poetry", primary: "arts-literature" },
  { slug: "writing", label: "Writing", primary: "arts-literature" },
  { slug: "film-tv", label: "Film & Television", primary: "arts-literature" },
  { slug: "music", label: "Music", primary: "arts-literature" },
  { slug: "visual-arts", label: "Visual Arts", primary: "arts-literature" },
  { slug: "design", label: "Design", primary: "arts-literature" },
  { slug: "architecture", label: "Architecture", primary: "arts-literature" },
  // environment-earth
  { slug: "climate", label: "Climate Change", primary: "environment-earth" },
  { slug: "ecosystems", label: "Ecosystems", primary: "environment-earth" },
  { slug: "animals", label: "Wildlife", primary: "environment-earth" },
  { slug: "conservation", label: "Conservation", primary: "environment-earth" },
  { slug: "sustainability", label: "Sustainability", primary: "environment-earth" },
  { slug: "agriculture", label: "Agriculture", primary: "environment-earth" },
];

const primaryBySlug = new Map(PRIMARY_CATEGORIES.map((c) => [c.slug, c]));
const topicBySlug = new Map(TOPIC_TAGS.map((t) => [t.slug, t]));

export function isPrimarySlug(value: string): boolean {
  return primaryBySlug.has(value);
}
export function isTopicSlug(value: string): boolean {
  return topicBySlug.has(value);
}
export function primaryLabel(slug: string | null): string | null {
  return slug ? (primaryBySlug.get(slug)?.label ?? null) : null;
}
export function topicLabel(slug: string): string {
  return topicBySlug.get(slug)?.label ?? slug;
}
// A topic belongs to exactly one primary — the picker only offers (and the
// server only accepts) topics of the article's selected primary category.
export function isTopicOfPrimary(slug: string, primary: string | null): boolean {
  return primary !== null && topicBySlug.get(slug)?.primary === primary;
}
export function topicsForPrimary(primary: string | null): TopicTag[] {
  if (!primary) return [];
  return TOPIC_TAGS.filter((tag) => tag.primary === primary);
}

// ─── Legacy value maps (migrations 0049/0050 + backward-compat) ─────────

// The editor's pre-taxonomy 10 display labels AND the short-lived 0049
// primary slugs → the founder's 14 primary slugs.
export const LEGACY_CATEGORY_TO_PRIMARY: Record<string, string> = {
  Literature: "arts-literature",
  Technology: "ai",
  Personal: "society-culture",
  Philosophy: "religion-philosophy",
  Culture: "society-culture",
  Science: "science-nature",
  Business: "business-economy",
  Health: "health-psychology",
  Travel: "society-culture",
  Politics: "politics-governance",
  literature: "arts-literature",
  personal: "society-culture",
  philosophy: "religion-philosophy",
  culture: "society-culture",
  science: "science-nature",
  business: "business-economy",
  health: "health-psychology",
  travel: "society-culture",
  politics: "politics-governance",
};

// The old 36 reader-interest display labels → canonical topic slugs.
export const LEGACY_INTEREST_TO_TOPIC: Record<string, string> = {
  Fiction: "literature",
  "Non-Fiction": "literature",
  Poetry: "poetry",
  "Science Fiction": "literature",
  Fantasy: "literature",
  Mystery: "literature",
  Thriller: "literature",
  Romance: "literature",
  Horror: "literature",
  Biography: "biography",
  History: "ancient-history",
  Philosophy: "philosophy",
  Psychology: "psychology",
  Science: "biology",
  Technology: "ai",
  Travel: "travel",
  "Food & Culture": "food",
  "Self-Help": "psychology",
  Business: "economics",
  Politics: "public-policy",
  "Art & Design": "design",
  Music: "music",
  "Film & TV": "film-tv",
  "Health & Wellness": "medicine",
  Environment: "ecosystems",
  Education: "education",
  Spirituality: "theology",
  Sports: "sports",

};

// An article's match set for personalization: its topic tags plus its
// primary slug — so a reader whose interest happens to be as broad as a
// primary still matches, while fine-grained tags do the real work.
export function articleMatchTags(primaryCategory: string | null, topicTags: string[]): Set<string> {
  const tags = new Set(topicTags);
  if (primaryCategory) tags.add(primaryCategory);
  return tags;
}
