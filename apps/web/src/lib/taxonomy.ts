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

// The founder's 14 primary categories.
export const PRIMARY_CATEGORIES: PrimaryCategory[] = [
  { slug: "society-culture", label: "Society & Culture" },
  { slug: "religion-philosophy", label: "Religion & Philosophy" },
  { slug: "history", label: "History" },
  { slug: "geography-places", label: "Geography & Places" },
  { slug: "politics-governance", label: "Politics & Governance" },
  { slug: "business-economy", label: "Business & Economy" },
  { slug: "science-nature", label: "Science & Nature" },
  { slug: "technology", label: "Technology" },
  { slug: "health-psychology", label: "Health & Psychology" },
  { slug: "people-biography", label: "People & Biography" },
  { slug: "arts-literature", label: "Arts & Literature" },
  { slug: "media-entertainment", label: "Media & Entertainment" },
  { slug: "food-lifestyle", label: "Food & Lifestyle" },
  { slug: "environment-earth", label: "Environment & Earth" },
];

// Canonical topic tags — the starter set, seeded from the founder's
// per-category lists and examples plus every pre-taxonomy reader
// interest. Grow freely; slugs are permanent once published.
export const TOPIC_TAGS: TopicTag[] = [
  // society-culture
  { slug: "race", label: "Race", primary: "society-culture" },
  { slug: "ethnicity", label: "Ethnicity", primary: "society-culture" },
  { slug: "gender", label: "Gender", primary: "society-culture" },
  { slug: "relationships", label: "Relationships", primary: "society-culture" },
  { slug: "traditions", label: "Traditions", primary: "society-culture" },
  { slug: "social-issues", label: "Social Issues", primary: "society-culture" },
  { slug: "communities", label: "Communities", primary: "society-culture" },
  { slug: "education", label: "Education", primary: "society-culture" },
  // religion-philosophy
  { slug: "islam", label: "Islam", primary: "religion-philosophy" },
  { slug: "christianity", label: "Christianity", primary: "religion-philosophy" },
  { slug: "hinduism", label: "Hinduism", primary: "religion-philosophy" },
  { slug: "buddhism", label: "Buddhism", primary: "religion-philosophy" },
  { slug: "god", label: "God", primary: "religion-philosophy" },
  { slug: "theology", label: "Theology", primary: "religion-philosophy" },
  { slug: "faith", label: "Faith", primary: "religion-philosophy" },
  { slug: "atheism", label: "Atheism", primary: "religion-philosophy" },
  { slug: "ethics", label: "Ethics", primary: "religion-philosophy" },
  { slug: "philosophy", label: "Philosophy", primary: "religion-philosophy" },
  { slug: "spirituality", label: "Spirituality", primary: "religion-philosophy" },
  { slug: "meaning-of-life", label: "Meaning of Life", primary: "religion-philosophy" },
  // history
  { slug: "history", label: "History", primary: "history" },
  { slug: "ancient-history", label: "Ancient History", primary: "history" },
  { slug: "empires", label: "Empires", primary: "history" },
  { slug: "wars", label: "Wars", primary: "history" },
  { slug: "civilizations", label: "Civilizations", primary: "history" },
  { slug: "colonialism", label: "Colonialism", primary: "history" },
  // geography-places
  { slug: "bangladesh", label: "Bangladesh", primary: "geography-places" },
  { slug: "south-asia", label: "South Asia", primary: "geography-places" },
  { slug: "countries", label: "Countries", primary: "geography-places" },
  { slug: "cities", label: "Cities", primary: "geography-places" },
  { slug: "mountains", label: "Mountains", primary: "geography-places" },
  { slug: "himalayas", label: "Himalayas", primary: "geography-places" },
  { slug: "rivers", label: "Rivers", primary: "geography-places" },
  { slug: "oceans", label: "Oceans", primary: "geography-places" },
  { slug: "islands", label: "Islands", primary: "geography-places" },
  { slug: "borders", label: "Borders", primary: "geography-places" },
  // politics-governance
  { slug: "politics", label: "Politics", primary: "politics-governance" },
  { slug: "elections", label: "Elections", primary: "politics-governance" },
  { slug: "laws", label: "Laws", primary: "politics-governance" },
  { slug: "diplomacy", label: "Diplomacy", primary: "politics-governance" },
  { slug: "geopolitics", label: "Geopolitics", primary: "politics-governance" },
  { slug: "public-policy", label: "Public Policy", primary: "politics-governance" },
  // business-economy
  { slug: "business", label: "Business", primary: "business-economy" },
  { slug: "finance", label: "Finance", primary: "business-economy" },
  { slug: "banking", label: "Banking", primary: "business-economy" },
  { slug: "investing", label: "Investing", primary: "business-economy" },
  { slug: "entrepreneurship", label: "Entrepreneurship", primary: "business-economy" },
  { slug: "economics", label: "Economics", primary: "business-economy" },
  { slug: "jobs", label: "Jobs", primary: "business-economy" },
  { slug: "markets", label: "Markets", primary: "business-economy" },
  // science-nature
  { slug: "science", label: "Science", primary: "science-nature" },
  { slug: "physics", label: "Physics", primary: "science-nature" },
  { slug: "biology", label: "Biology", primary: "science-nature" },
  { slug: "chemistry", label: "Chemistry", primary: "science-nature" },
  { slug: "astronomy", label: "Astronomy", primary: "science-nature" },
  { slug: "space", label: "Space", primary: "science-nature" },
  { slug: "animals", label: "Animals", primary: "science-nature" },
  { slug: "evolution", label: "Evolution", primary: "science-nature" },
  { slug: "science-fiction", label: "Science Fiction", primary: "arts-literature" },
  // technology
  { slug: "technology", label: "Technology", primary: "technology" },
  { slug: "ai", label: "AI", primary: "technology" },
  { slug: "software-development", label: "Software Development", primary: "technology" },
  { slug: "cybersecurity", label: "Cybersecurity", primary: "technology" },
  { slug: "internet", label: "Internet", primary: "technology" },
  { slug: "gadgets", label: "Gadgets", primary: "technology" },
  { slug: "robotics", label: "Robotics", primary: "technology" },
  // health-psychology
  { slug: "medicine", label: "Medicine", primary: "health-psychology" },
  { slug: "mental-health", label: "Mental Health", primary: "health-psychology" },
  { slug: "psychology", label: "Psychology", primary: "health-psychology" },
  { slug: "fitness", label: "Fitness", primary: "health-psychology" },
  { slug: "nutrition", label: "Nutrition", primary: "health-psychology" },
  { slug: "health-wellness", label: "Health & Wellness", primary: "health-psychology" },
  { slug: "self-help", label: "Self-Help", primary: "health-psychology" },
  // people-biography
  { slug: "biography", label: "Biography", primary: "people-biography" },
  { slug: "thinkers", label: "Thinkers", primary: "people-biography" },
  { slug: "scientists", label: "Scientists", primary: "people-biography" },
  { slug: "leaders", label: "Leaders", primary: "people-biography" },
  { slug: "writers", label: "Writers", primary: "people-biography" },
  // arts-literature
  { slug: "fiction", label: "Fiction", primary: "arts-literature" },
  { slug: "non-fiction", label: "Non-Fiction", primary: "arts-literature" },
  { slug: "poetry", label: "Poetry", primary: "arts-literature" },
  { slug: "fantasy", label: "Fantasy", primary: "arts-literature" },
  { slug: "mystery", label: "Mystery", primary: "arts-literature" },
  { slug: "thriller", label: "Thriller", primary: "arts-literature" },
  { slug: "romance", label: "Romance", primary: "arts-literature" },
  { slug: "horror", label: "Horror", primary: "arts-literature" },
  { slug: "books", label: "Books", primary: "arts-literature" },
  { slug: "writing", label: "Writing", primary: "arts-literature" },
  { slug: "painting", label: "Painting", primary: "arts-literature" },
  { slug: "design", label: "Design", primary: "arts-literature" },
  { slug: "architecture", label: "Architecture", primary: "arts-literature" },
  { slug: "art-design", label: "Art & Design", primary: "arts-literature" },
  // media-entertainment
  { slug: "film-tv", label: "Film & TV", primary: "media-entertainment" },
  { slug: "music", label: "Music", primary: "media-entertainment" },
  { slug: "gaming", label: "Gaming", primary: "media-entertainment" },
  { slug: "journalism", label: "Journalism", primary: "media-entertainment" },
  { slug: "creators", label: "Creators", primary: "media-entertainment" },
  { slug: "sports", label: "Sports", primary: "media-entertainment" },
  { slug: "humor", label: "Humor", primary: "media-entertainment" },
  { slug: "true-crime", label: "True Crime", primary: "media-entertainment" },
  // food-lifestyle
  { slug: "food", label: "Food", primary: "food-lifestyle" },
  { slug: "cooking", label: "Cooking", primary: "food-lifestyle" },
  { slug: "cuisine", label: "Cuisine", primary: "food-lifestyle" },
  { slug: "travel", label: "Travel", primary: "food-lifestyle" },
  { slug: "fashion", label: "Fashion", primary: "food-lifestyle" },
  { slug: "home", label: "Home", primary: "food-lifestyle" },
  { slug: "habits", label: "Habits", primary: "food-lifestyle" },
  { slug: "food-culture", label: "Food & Culture", primary: "food-lifestyle" },
  // environment-earth
  { slug: "climate", label: "Climate", primary: "environment-earth" },
  { slug: "environment", label: "Environment", primary: "environment-earth" },
  { slug: "ecosystems", label: "Ecosystems", primary: "environment-earth" },
  { slug: "conservation", label: "Conservation", primary: "environment-earth" },
  { slug: "sustainability", label: "Sustainability", primary: "environment-earth" },
  { slug: "disasters", label: "Disasters", primary: "environment-earth" },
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
  Technology: "technology",
  Personal: "food-lifestyle",
  Philosophy: "religion-philosophy",
  Culture: "society-culture",
  Science: "science-nature",
  Business: "business-economy",
  Health: "health-psychology",
  Travel: "food-lifestyle",
  Politics: "politics-governance",
  literature: "arts-literature",
  personal: "food-lifestyle",
  philosophy: "religion-philosophy",
  culture: "society-culture",
  science: "science-nature",
  business: "business-economy",
  health: "health-psychology",
  travel: "food-lifestyle",
  politics: "politics-governance",
};

// The old 36 reader-interest display labels → canonical topic slugs.
export const LEGACY_INTEREST_TO_TOPIC: Record<string, string> = {
  Fiction: "fiction",
  "Non-Fiction": "non-fiction",
  Poetry: "poetry",
  "Science Fiction": "science-fiction",
  Fantasy: "fantasy",
  Mystery: "mystery",
  Thriller: "thriller",
  Romance: "romance",
  Horror: "horror",
  Biography: "biography",
  History: "history",
  Philosophy: "philosophy",
  Psychology: "psychology",
  Science: "science",
  Technology: "technology",
  Travel: "travel",
  "Food & Culture": "food-culture",
  "Self-Help": "self-help",
  Business: "business",
  Politics: "politics",
  "Art & Design": "art-design",
  Music: "music",
  "Film & TV": "film-tv",
  "Health & Wellness": "health-wellness",
  Environment: "environment",
  Education: "education",
  Spirituality: "spirituality",
  Sports: "sports",
  Humor: "humor",
  "True Crime": "true-crime",
};

// An article's match set for personalization: its topic tags plus its
// primary slug — so a reader whose interest happens to be as broad as a
// primary still matches, while fine-grained tags do the real work.
export function articleMatchTags(primaryCategory: string | null, topicTags: string[]): Set<string> {
  const tags = new Set(topicTags);
  if (primaryCategory) tags.add(primaryCategory);
  return tags;
}
