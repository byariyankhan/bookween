import { sql, type Kysely } from "kysely";

// Reader interests become the 14 primary-category slugs (founder's call —
// the full topic list overwhelmed the picker). Existing topic-slug
// interests upgrade to their topic's primary, deduplicated. Matching is
// unaffected: an article's match set already includes its primary slug.
export async function up(db: Kysely<unknown>): Promise<void> {
  const topicToPrimary: Record<string, string> = {
    // society-culture
    race: "society-culture", ethnicity: "society-culture", gender: "society-culture",
    relationships: "society-culture", traditions: "society-culture",
    "social-issues": "society-culture", communities: "society-culture", education: "society-culture",
    // religion-philosophy
    islam: "religion-philosophy", christianity: "religion-philosophy", hinduism: "religion-philosophy",
    buddhism: "religion-philosophy", god: "religion-philosophy", theology: "religion-philosophy",
    faith: "religion-philosophy", atheism: "religion-philosophy", ethics: "religion-philosophy",
    philosophy: "religion-philosophy", spirituality: "religion-philosophy",
    "meaning-of-life": "religion-philosophy",
    // history
    history: "history", "ancient-history": "history", empires: "history", wars: "history",
    civilizations: "history", colonialism: "history",
    // geography-places
    bangladesh: "geography-places", "south-asia": "geography-places", countries: "geography-places",
    cities: "geography-places", mountains: "geography-places", himalayas: "geography-places",
    rivers: "geography-places", oceans: "geography-places", islands: "geography-places",
    borders: "geography-places",
    // politics-governance
    politics: "politics-governance", elections: "politics-governance", laws: "politics-governance",
    diplomacy: "politics-governance", geopolitics: "politics-governance",
    "public-policy": "politics-governance",
    // business-economy
    business: "business-economy", finance: "business-economy", banking: "business-economy",
    investing: "business-economy", entrepreneurship: "business-economy",
    economics: "business-economy", jobs: "business-economy", markets: "business-economy",
    // science-nature
    science: "science-nature", physics: "science-nature", biology: "science-nature",
    chemistry: "science-nature", astronomy: "science-nature", space: "science-nature",
    animals: "science-nature", evolution: "science-nature",
    // technology
    technology: "technology", ai: "technology", "software-development": "technology",
    cybersecurity: "technology", internet: "technology", gadgets: "technology",
    robotics: "technology",
    // health-psychology
    medicine: "health-psychology", "mental-health": "health-psychology",
    psychology: "health-psychology", fitness: "health-psychology", nutrition: "health-psychology",
    "health-wellness": "health-psychology", "self-help": "health-psychology",
    // people-biography
    biography: "people-biography", thinkers: "people-biography", scientists: "people-biography",
    leaders: "people-biography", writers: "people-biography",
    // arts-literature
    fiction: "arts-literature", "non-fiction": "arts-literature", poetry: "arts-literature",
    "science-fiction": "arts-literature", fantasy: "arts-literature", mystery: "arts-literature",
    thriller: "arts-literature", romance: "arts-literature", horror: "arts-literature",
    books: "arts-literature", writing: "arts-literature", painting: "arts-literature",
    design: "arts-literature", architecture: "arts-literature", "art-design": "arts-literature",
    // media-entertainment
    "film-tv": "media-entertainment", music: "media-entertainment", gaming: "media-entertainment",
    journalism: "media-entertainment", creators: "media-entertainment",
    sports: "media-entertainment", humor: "media-entertainment", "true-crime": "media-entertainment",
    // food-lifestyle
    food: "food-lifestyle", cooking: "food-lifestyle", cuisine: "food-lifestyle",
    travel: "food-lifestyle", fashion: "food-lifestyle", home: "food-lifestyle",
    habits: "food-lifestyle", "food-culture": "food-lifestyle",
    // environment-earth
    climate: "environment-earth", environment: "environment-earth", ecosystems: "environment-earth",
    conservation: "environment-earth", sustainability: "environment-earth",
    disasters: "environment-earth", agriculture: "environment-earth",
  };
  for (const [topic, primary] of Object.entries(topicToPrimary)) {
    await sql`
      update "profile"
      set "interests" = array_replace("interests", ${topic}, ${primary})
      where ${topic} = any("interests")
    `.execute(db);
  }
  // Deduplicate (several topics collapse into one primary).
  await sql`
    update "profile"
    set "interests" = (
      select coalesce(array_agg(distinct value), '{}')
      from unnest("interests") as value
    )
    where array_length("interests", 1) > 0
  `.execute(db);
}

export async function down(): Promise<void> {
  // Topic-level interests can't be reconstructed from primaries — a
  // rollback keeps the primary-level values.
}
