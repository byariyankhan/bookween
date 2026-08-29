import { sql, type Kysely } from "kysely";

// The founder's taxonomy refinement (2026-08-29): "professional, not cheap,
// and very few / well organised". 14 primary categories -> 10, ~120 topic
// tags -> 65 (six to eight per category).
//
// Four primaries are retired because they were FORMS or LIFESTYLE LABELS
// rather than subjects — a biography of a scientist is Science or History,
// not "People & Biography"; a film essay is Arts, not "Entertainment":
//
//   geography-places   -> society-culture   (its one surviving topic, cities)
//   people-biography   -> history           (biography is a form, now a topic)
//   media-entertainment-> arts-literature   (film, music) + society-culture
//   food-lifestyle     -> society-culture   (food, travel as topics)
//
// NOTHING IS DELETED. Retired rows are deactivated (isActive = false) so a
// post or reader interest that already carries one of these slugs still
// resolves a label; 0055's own semantics are "a deactivated row disappears
// from the pickers and stops validating for NEW content". Existing content
// is REMAPPED here rather than left pointing at an inactive primary, so a
// published post keeps a live category page and a reader keeps a matching
// interest.
//
// Topic rules applied: a topic is a SUBJECT, never a synonym of its own
// parent (the "history" topic under History, "technology" under Technology,
// "science", "business", "environment", "politics" all go), never a bare
// identity word standing alone (race / ethnicity / gender / god / atheism —
// these read as comment-section bait on a platform whose promise is
// credentialed writing), and never a near-duplicate of a sibling (food /
// cooking / cuisine / food-culture were four rows for one subject).

type Cat = { slug: string; label: string; sortOrder: number };
type Topic = { slug: string; label: string; primary: string };

const CATEGORIES: Cat[] = [
  { slug: "society-culture", label: "Society & Culture", sortOrder: 0 },
  { slug: "politics-governance", label: "Politics & Policy", sortOrder: 1 },
  { slug: "business-economy", label: "Business & Economics", sortOrder: 2 },
  { slug: "science-nature", label: "Science", sortOrder: 3 },
  { slug: "technology", label: "Technology", sortOrder: 4 },
  { slug: "health-psychology", label: "Health & Psychology", sortOrder: 5 },
  { slug: "history", label: "History", sortOrder: 6 },
  { slug: "religion-philosophy", label: "Philosophy & Religion", sortOrder: 7 },
  { slug: "arts-literature", label: "Arts & Literature", sortOrder: 8 },
  { slug: "environment-earth", label: "Environment & Climate", sortOrder: 9 },
];

const RETIRED_CATEGORIES = [
  "geography-places",
  "people-biography",
  "media-entertainment",
  "food-lifestyle",
];

// Retired primary -> the surviving primary its content moves to.
const CATEGORY_REMAP: Record<string, string> = {
  "geography-places": "society-culture",
  "people-biography": "history",
  "media-entertainment": "arts-literature",
  "food-lifestyle": "society-culture",
};

const TOPICS: Topic[] = [
  { slug: "education", label: "Education", primary: "society-culture" },
  { slug: "journalism", label: "Media & Journalism", primary: "society-culture" },
  { slug: "cities", label: "Cities & Urban Life", primary: "society-culture" },
  { slug: "relationships", label: "Family & Relationships", primary: "society-culture" },
  { slug: "inequality", label: "Inequality", primary: "society-culture" },
  { slug: "sports", label: "Sport", primary: "society-culture" },
  { slug: "travel", label: "Travel", primary: "society-culture" },
  { slug: "food", label: "Food", primary: "society-culture" },

  { slug: "elections", label: "Elections", primary: "politics-governance" },
  { slug: "public-policy", label: "Public Policy", primary: "politics-governance" },
  { slug: "laws", label: "Law & Justice", primary: "politics-governance" },
  { slug: "human-rights", label: "Human Rights", primary: "politics-governance" },
  { slug: "diplomacy", label: "Diplomacy", primary: "politics-governance" },
  { slug: "geopolitics", label: "Geopolitics", primary: "politics-governance" },

  { slug: "economics", label: "Economics", primary: "business-economy" },
  { slug: "finance", label: "Finance", primary: "business-economy" },
  { slug: "investing", label: "Investing", primary: "business-economy" },
  { slug: "entrepreneurship", label: "Entrepreneurship", primary: "business-economy" },
  { slug: "management", label: "Management", primary: "business-economy" },
  { slug: "jobs", label: "Work & Careers", primary: "business-economy" },

  { slug: "physics", label: "Physics", primary: "science-nature" },
  { slug: "chemistry", label: "Chemistry", primary: "science-nature" },
  { slug: "biology", label: "Biology", primary: "science-nature" },
  { slug: "astronomy", label: "Astronomy", primary: "science-nature" },
  { slug: "mathematics", label: "Mathematics", primary: "science-nature" },
  { slug: "evolution", label: "Evolution", primary: "science-nature" },

  { slug: "ai", label: "Artificial Intelligence", primary: "technology" },
  { slug: "software-development", label: "Software Engineering", primary: "technology" },
  { slug: "engineering", label: "Engineering", primary: "technology" },
  { slug: "cybersecurity", label: "Cybersecurity", primary: "technology" },
  { slug: "internet", label: "Internet & Networks", primary: "technology" },
  { slug: "robotics", label: "Robotics", primary: "technology" },

  { slug: "medicine", label: "Medicine", primary: "health-psychology" },
  { slug: "public-health", label: "Public Health", primary: "health-psychology" },
  { slug: "mental-health", label: "Mental Health", primary: "health-psychology" },
  { slug: "psychology", label: "Psychology", primary: "health-psychology" },
  { slug: "nutrition", label: "Nutrition", primary: "health-psychology" },
  { slug: "fitness", label: "Fitness", primary: "health-psychology" },

  { slug: "ancient-history", label: "Ancient History", primary: "history" },
  { slug: "civilizations", label: "Civilizations", primary: "history" },
  { slug: "empires", label: "Empires", primary: "history" },
  { slug: "wars", label: "War & Conflict", primary: "history" },
  { slug: "colonialism", label: "Colonialism", primary: "history" },
  { slug: "biography", label: "Biography", primary: "history" },

  { slug: "philosophy", label: "Philosophy", primary: "religion-philosophy" },
  { slug: "ethics", label: "Ethics", primary: "religion-philosophy" },
  { slug: "theology", label: "Theology", primary: "religion-philosophy" },
  { slug: "islam", label: "Islam", primary: "religion-philosophy" },
  { slug: "christianity", label: "Christianity", primary: "religion-philosophy" },
  { slug: "hinduism", label: "Hinduism", primary: "religion-philosophy" },
  { slug: "buddhism", label: "Buddhism", primary: "religion-philosophy" },

  { slug: "literature", label: "Literature", primary: "arts-literature" },
  { slug: "poetry", label: "Poetry", primary: "arts-literature" },
  { slug: "writing", label: "Writing", primary: "arts-literature" },
  { slug: "film-tv", label: "Film & Television", primary: "arts-literature" },
  { slug: "music", label: "Music", primary: "arts-literature" },
  { slug: "visual-arts", label: "Visual Arts", primary: "arts-literature" },
  { slug: "design", label: "Design", primary: "arts-literature" },
  { slug: "architecture", label: "Architecture", primary: "arts-literature" },

  { slug: "climate", label: "Climate Change", primary: "environment-earth" },
  { slug: "ecosystems", label: "Ecosystems", primary: "environment-earth" },
  { slug: "animals", label: "Wildlife", primary: "environment-earth" },
  { slug: "conservation", label: "Conservation", primary: "environment-earth" },
  { slug: "sustainability", label: "Sustainability", primary: "environment-earth" },
  { slug: "agriculture", label: "Agriculture", primary: "environment-earth" },
];

// Retired topic -> its closest surviving successor, or null to drop the tag
// from the array entirely. A successor is only named where one genuinely
// carries the same subject; "traditions" and "gaming" have no honest home in
// the new set, so they are removed rather than filed somewhere wrong.
const TOPIC_REMAP: Record<string, string | null> = {
  race: "inequality",
  ethnicity: "inequality",
  gender: "inequality",
  "social-issues": "inequality",
  traditions: null,
  communities: null,

  god: "theology",
  faith: "theology",
  spirituality: "theology",
  atheism: "philosophy",
  "meaning-of-life": "philosophy",

  history: null, // same name as its own parent category

  bangladesh: null,
  "south-asia": null,
  countries: null,
  mountains: null,
  himalayas: null,
  rivers: null,
  oceans: null,
  islands: null,
  borders: null,

  politics: null, // same as parent

  business: null, // same as parent
  banking: "finance",
  markets: "finance",

  science: null, // same as parent
  space: "astronomy",
  "science-fiction": "literature",

  technology: null, // same as parent
  gadgets: null,

  "health-wellness": "medicine",
  "self-help": "psychology",

  thinkers: "biography",
  scientists: "biography",
  leaders: "biography",
  writers: "biography",

  fiction: "literature",
  "non-fiction": "literature",
  fantasy: "literature",
  mystery: "literature",
  thriller: "literature",
  romance: "literature",
  horror: "literature",
  books: "literature",
  painting: "visual-arts",
  "art-design": "visual-arts",

  gaming: null,
  creators: null,
  humor: null,
  "true-crime": null,

  cooking: "food",
  cuisine: "food",
  "food-culture": "food",
  fashion: null,
  home: null,
  habits: null,

  environment: null, // same as parent
  disasters: null,
};

export async function up(db: Kysely<unknown>): Promise<void> {
  // 1. Categories: relabel + reorder the survivors, deactivate the retired.
  for (const category of CATEGORIES) {
    await sql`
      insert into "contentCategory" ("slug", "label", "sortOrder", "isActive")
      values (${category.slug}, ${category.label}, ${category.sortOrder}, true)
      on conflict ("slug") do update
      set "label" = excluded."label",
          "sortOrder" = excluded."sortOrder",
          "isActive" = true
    `.execute(db);
  }
  for (const slug of RETIRED_CATEGORIES) {
    await sql`update "contentCategory" set "isActive" = false where "slug" = ${slug}`.execute(db);
  }

  // 2. Topics: upsert the 65 survivors (label + re-parent), deactivate the rest.
  for (const topic of TOPICS) {
    await sql`
      insert into "contentTopic" ("slug", "label", "primary", "isActive")
      values (${topic.slug}, ${topic.label}, ${topic.primary}, true)
      on conflict ("slug") do update
      set "label" = excluded."label",
          "primary" = excluded."primary",
          "isActive" = true
    `.execute(db);
  }
  const keptSlugs = TOPICS.map((topic) => topic.slug);
  await sql`
    update "contentTopic"
    set "isActive" = false
    where "slug" <> all(${sql.val(keptSlugs)}::text[])
  `.execute(db);

  // 3. Existing posts: move a retired primary onto its successor.
  for (const [from, to] of Object.entries(CATEGORY_REMAP)) {
    await sql`update "post" set "primaryCategory" = ${to} where "primaryCategory" = ${from}`.execute(db);
  }

  // 4. Existing posts + reader interests: remap or drop retired topic slugs.
  //    array_replace can produce duplicates, so a dedupe pass follows.
  for (const [from, to] of Object.entries(TOPIC_REMAP)) {
    if (to === null) {
      await sql`
        update "post" set "topicTags" = array_remove("topicTags", ${from})
        where ${from} = any("topicTags")
      `.execute(db);
    } else {
      await sql`
        update "post" set "topicTags" = array_replace("topicTags", ${from}, ${to})
        where ${from} = any("topicTags")
      `.execute(db);
    }
  }
  await sql`
    update "post"
    set "topicTags" = (select coalesce(array_agg(distinct tag), '{}') from unnest("topicTags") as tag)
    where array_length("topicTags", 1) > 1
  `.execute(db);

  // Reader interests store PRIMARY slugs (lib/reading-interests.ts), so only
  // the four retired primaries need remapping here.
  for (const [from, to] of Object.entries(CATEGORY_REMAP)) {
    await sql`
      update "profile" set "interests" = array_replace("interests", ${from}, ${to})
      where ${from} = any("interests")
    `.execute(db);
  }
  await sql`
    update "profile"
    set "interests" = (select coalesce(array_agg(distinct interest), '{}') from unnest("interests") as interest)
    where array_length("interests", 1) > 1
  `.execute(db);

  // 5. The [primary label] display mirror on older surfaces.
  await sql`
    update "post" p
    set "categoryTags" = array[c."label"]
    from "contentCategory" c
    where p."primaryCategory" = c."slug"
  `.execute(db);
}

export async function down(): Promise<void> {
  // Not reversible: several retired topics collapse onto one successor
  // (fiction/fantasy/romance -> literature), so the original tag of a given
  // post cannot be recovered. The retired rows themselves are still present
  // and can be reactivated from /admin/categories.
}
