import type { Kysely } from "kysely";

// The content taxonomy moves from code (lib/taxonomy.ts) into the database,
// exactly the way the verification categories did in 0042 — the founder
// asked for a dashboard screen that can add, edit, re-parent, and delete
// categories/topics, and a code-level list can only do that via deploys.
// Seeded verbatim from the code lists this migration retires as the source
// of truth (they remain in lib/taxonomy.ts only as display fallbacks and
// legacy-value maps). Slugs are permanent identities; posts and reader
// interests store slugs, so label edits never break matching.
//
// isActive: a deactivated row disappears from the pickers and stops
// validating for NEW content, but already-published posts keep their slug
// (display falls back gracefully). Hard DELETE is allowed from the admin
// screen with the same semantics — the row is simply gone from offer +
// validation; stored slugs on old posts stay as inert history.

const CATEGORIES: { slug: string; label: string; sortOrder: number }[] = [
  {
    "slug": "society-culture",
    "label": "Society & Culture",
    "sortOrder": 0
  },
  {
    "slug": "religion-philosophy",
    "label": "Religion & Philosophy",
    "sortOrder": 1
  },
  {
    "slug": "history",
    "label": "History",
    "sortOrder": 2
  },
  {
    "slug": "geography-places",
    "label": "Geography & Places",
    "sortOrder": 3
  },
  {
    "slug": "politics-governance",
    "label": "Politics & Governance",
    "sortOrder": 4
  },
  {
    "slug": "business-economy",
    "label": "Business & Economy",
    "sortOrder": 5
  },
  {
    "slug": "science-nature",
    "label": "Science & Nature",
    "sortOrder": 6
  },
  {
    "slug": "technology",
    "label": "Technology",
    "sortOrder": 7
  },
  {
    "slug": "health-psychology",
    "label": "Health & Psychology",
    "sortOrder": 8
  },
  {
    "slug": "people-biography",
    "label": "People & Biography",
    "sortOrder": 9
  },
  {
    "slug": "arts-literature",
    "label": "Arts & Literature",
    "sortOrder": 10
  },
  {
    "slug": "media-entertainment",
    "label": "Media & Entertainment",
    "sortOrder": 11
  },
  {
    "slug": "food-lifestyle",
    "label": "Food & Lifestyle",
    "sortOrder": 12
  },
  {
    "slug": "environment-earth",
    "label": "Environment & Earth",
    "sortOrder": 13
  }
];

const TOPICS: { slug: string; label: string; primary: string }[] = [
  {
    "slug": "race",
    "label": "Race",
    "primary": "society-culture"
  },
  {
    "slug": "ethnicity",
    "label": "Ethnicity",
    "primary": "society-culture"
  },
  {
    "slug": "gender",
    "label": "Gender",
    "primary": "society-culture"
  },
  {
    "slug": "relationships",
    "label": "Relationships",
    "primary": "society-culture"
  },
  {
    "slug": "traditions",
    "label": "Traditions",
    "primary": "society-culture"
  },
  {
    "slug": "social-issues",
    "label": "Social Issues",
    "primary": "society-culture"
  },
  {
    "slug": "communities",
    "label": "Communities",
    "primary": "society-culture"
  },
  {
    "slug": "education",
    "label": "Education",
    "primary": "society-culture"
  },
  {
    "slug": "islam",
    "label": "Islam",
    "primary": "religion-philosophy"
  },
  {
    "slug": "christianity",
    "label": "Christianity",
    "primary": "religion-philosophy"
  },
  {
    "slug": "hinduism",
    "label": "Hinduism",
    "primary": "religion-philosophy"
  },
  {
    "slug": "buddhism",
    "label": "Buddhism",
    "primary": "religion-philosophy"
  },
  {
    "slug": "god",
    "label": "God",
    "primary": "religion-philosophy"
  },
  {
    "slug": "theology",
    "label": "Theology",
    "primary": "religion-philosophy"
  },
  {
    "slug": "faith",
    "label": "Faith",
    "primary": "religion-philosophy"
  },
  {
    "slug": "atheism",
    "label": "Atheism",
    "primary": "religion-philosophy"
  },
  {
    "slug": "ethics",
    "label": "Ethics",
    "primary": "religion-philosophy"
  },
  {
    "slug": "philosophy",
    "label": "Philosophy",
    "primary": "religion-philosophy"
  },
  {
    "slug": "spirituality",
    "label": "Spirituality",
    "primary": "religion-philosophy"
  },
  {
    "slug": "meaning-of-life",
    "label": "Meaning of Life",
    "primary": "religion-philosophy"
  },
  {
    "slug": "history",
    "label": "History",
    "primary": "history"
  },
  {
    "slug": "ancient-history",
    "label": "Ancient History",
    "primary": "history"
  },
  {
    "slug": "empires",
    "label": "Empires",
    "primary": "history"
  },
  {
    "slug": "wars",
    "label": "Wars",
    "primary": "history"
  },
  {
    "slug": "civilizations",
    "label": "Civilizations",
    "primary": "history"
  },
  {
    "slug": "colonialism",
    "label": "Colonialism",
    "primary": "history"
  },
  {
    "slug": "bangladesh",
    "label": "Bangladesh",
    "primary": "geography-places"
  },
  {
    "slug": "south-asia",
    "label": "South Asia",
    "primary": "geography-places"
  },
  {
    "slug": "countries",
    "label": "Countries",
    "primary": "geography-places"
  },
  {
    "slug": "cities",
    "label": "Cities",
    "primary": "geography-places"
  },
  {
    "slug": "mountains",
    "label": "Mountains",
    "primary": "geography-places"
  },
  {
    "slug": "himalayas",
    "label": "Himalayas",
    "primary": "geography-places"
  },
  {
    "slug": "rivers",
    "label": "Rivers",
    "primary": "geography-places"
  },
  {
    "slug": "oceans",
    "label": "Oceans",
    "primary": "geography-places"
  },
  {
    "slug": "islands",
    "label": "Islands",
    "primary": "geography-places"
  },
  {
    "slug": "borders",
    "label": "Borders",
    "primary": "geography-places"
  },
  {
    "slug": "politics",
    "label": "Politics",
    "primary": "politics-governance"
  },
  {
    "slug": "elections",
    "label": "Elections",
    "primary": "politics-governance"
  },
  {
    "slug": "laws",
    "label": "Laws",
    "primary": "politics-governance"
  },
  {
    "slug": "diplomacy",
    "label": "Diplomacy",
    "primary": "politics-governance"
  },
  {
    "slug": "geopolitics",
    "label": "Geopolitics",
    "primary": "politics-governance"
  },
  {
    "slug": "public-policy",
    "label": "Public Policy",
    "primary": "politics-governance"
  },
  {
    "slug": "business",
    "label": "Business",
    "primary": "business-economy"
  },
  {
    "slug": "finance",
    "label": "Finance",
    "primary": "business-economy"
  },
  {
    "slug": "banking",
    "label": "Banking",
    "primary": "business-economy"
  },
  {
    "slug": "investing",
    "label": "Investing",
    "primary": "business-economy"
  },
  {
    "slug": "entrepreneurship",
    "label": "Entrepreneurship",
    "primary": "business-economy"
  },
  {
    "slug": "economics",
    "label": "Economics",
    "primary": "business-economy"
  },
  {
    "slug": "jobs",
    "label": "Jobs",
    "primary": "business-economy"
  },
  {
    "slug": "markets",
    "label": "Markets",
    "primary": "business-economy"
  },
  {
    "slug": "science",
    "label": "Science",
    "primary": "science-nature"
  },
  {
    "slug": "physics",
    "label": "Physics",
    "primary": "science-nature"
  },
  {
    "slug": "biology",
    "label": "Biology",
    "primary": "science-nature"
  },
  {
    "slug": "chemistry",
    "label": "Chemistry",
    "primary": "science-nature"
  },
  {
    "slug": "astronomy",
    "label": "Astronomy",
    "primary": "science-nature"
  },
  {
    "slug": "space",
    "label": "Space",
    "primary": "science-nature"
  },
  {
    "slug": "animals",
    "label": "Animals",
    "primary": "science-nature"
  },
  {
    "slug": "evolution",
    "label": "Evolution",
    "primary": "science-nature"
  },
  {
    "slug": "science-fiction",
    "label": "Science Fiction",
    "primary": "arts-literature"
  },
  {
    "slug": "technology",
    "label": "Technology",
    "primary": "technology"
  },
  {
    "slug": "ai",
    "label": "AI",
    "primary": "technology"
  },
  {
    "slug": "software-development",
    "label": "Software Development",
    "primary": "technology"
  },
  {
    "slug": "cybersecurity",
    "label": "Cybersecurity",
    "primary": "technology"
  },
  {
    "slug": "internet",
    "label": "Internet",
    "primary": "technology"
  },
  {
    "slug": "gadgets",
    "label": "Gadgets",
    "primary": "technology"
  },
  {
    "slug": "robotics",
    "label": "Robotics",
    "primary": "technology"
  },
  {
    "slug": "medicine",
    "label": "Medicine",
    "primary": "health-psychology"
  },
  {
    "slug": "mental-health",
    "label": "Mental Health",
    "primary": "health-psychology"
  },
  {
    "slug": "psychology",
    "label": "Psychology",
    "primary": "health-psychology"
  },
  {
    "slug": "fitness",
    "label": "Fitness",
    "primary": "health-psychology"
  },
  {
    "slug": "nutrition",
    "label": "Nutrition",
    "primary": "health-psychology"
  },
  {
    "slug": "health-wellness",
    "label": "Health & Wellness",
    "primary": "health-psychology"
  },
  {
    "slug": "self-help",
    "label": "Self-Help",
    "primary": "health-psychology"
  },
  {
    "slug": "biography",
    "label": "Biography",
    "primary": "people-biography"
  },
  {
    "slug": "thinkers",
    "label": "Thinkers",
    "primary": "people-biography"
  },
  {
    "slug": "scientists",
    "label": "Scientists",
    "primary": "people-biography"
  },
  {
    "slug": "leaders",
    "label": "Leaders",
    "primary": "people-biography"
  },
  {
    "slug": "writers",
    "label": "Writers",
    "primary": "people-biography"
  },
  {
    "slug": "fiction",
    "label": "Fiction",
    "primary": "arts-literature"
  },
  {
    "slug": "non-fiction",
    "label": "Non-Fiction",
    "primary": "arts-literature"
  },
  {
    "slug": "poetry",
    "label": "Poetry",
    "primary": "arts-literature"
  },
  {
    "slug": "fantasy",
    "label": "Fantasy",
    "primary": "arts-literature"
  },
  {
    "slug": "mystery",
    "label": "Mystery",
    "primary": "arts-literature"
  },
  {
    "slug": "thriller",
    "label": "Thriller",
    "primary": "arts-literature"
  },
  {
    "slug": "romance",
    "label": "Romance",
    "primary": "arts-literature"
  },
  {
    "slug": "horror",
    "label": "Horror",
    "primary": "arts-literature"
  },
  {
    "slug": "books",
    "label": "Books",
    "primary": "arts-literature"
  },
  {
    "slug": "writing",
    "label": "Writing",
    "primary": "arts-literature"
  },
  {
    "slug": "painting",
    "label": "Painting",
    "primary": "arts-literature"
  },
  {
    "slug": "design",
    "label": "Design",
    "primary": "arts-literature"
  },
  {
    "slug": "architecture",
    "label": "Architecture",
    "primary": "arts-literature"
  },
  {
    "slug": "art-design",
    "label": "Art & Design",
    "primary": "arts-literature"
  },
  {
    "slug": "film-tv",
    "label": "Film & TV",
    "primary": "media-entertainment"
  },
  {
    "slug": "music",
    "label": "Music",
    "primary": "media-entertainment"
  },
  {
    "slug": "gaming",
    "label": "Gaming",
    "primary": "media-entertainment"
  },
  {
    "slug": "journalism",
    "label": "Journalism",
    "primary": "media-entertainment"
  },
  {
    "slug": "creators",
    "label": "Creators",
    "primary": "media-entertainment"
  },
  {
    "slug": "sports",
    "label": "Sports",
    "primary": "media-entertainment"
  },
  {
    "slug": "humor",
    "label": "Humor",
    "primary": "media-entertainment"
  },
  {
    "slug": "true-crime",
    "label": "True Crime",
    "primary": "media-entertainment"
  },
  {
    "slug": "food",
    "label": "Food",
    "primary": "food-lifestyle"
  },
  {
    "slug": "cooking",
    "label": "Cooking",
    "primary": "food-lifestyle"
  },
  {
    "slug": "cuisine",
    "label": "Cuisine",
    "primary": "food-lifestyle"
  },
  {
    "slug": "travel",
    "label": "Travel",
    "primary": "food-lifestyle"
  },
  {
    "slug": "fashion",
    "label": "Fashion",
    "primary": "food-lifestyle"
  },
  {
    "slug": "home",
    "label": "Home",
    "primary": "food-lifestyle"
  },
  {
    "slug": "habits",
    "label": "Habits",
    "primary": "food-lifestyle"
  },
  {
    "slug": "food-culture",
    "label": "Food & Culture",
    "primary": "food-lifestyle"
  },
  {
    "slug": "climate",
    "label": "Climate",
    "primary": "environment-earth"
  },
  {
    "slug": "environment",
    "label": "Environment",
    "primary": "environment-earth"
  },
  {
    "slug": "ecosystems",
    "label": "Ecosystems",
    "primary": "environment-earth"
  },
  {
    "slug": "conservation",
    "label": "Conservation",
    "primary": "environment-earth"
  },
  {
    "slug": "sustainability",
    "label": "Sustainability",
    "primary": "environment-earth"
  },
  {
    "slug": "disasters",
    "label": "Disasters",
    "primary": "environment-earth"
  },
  {
    "slug": "agriculture",
    "label": "Agriculture",
    "primary": "environment-earth"
  }
];

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("contentCategory")
    .addColumn("slug", "text", (col) => col.primaryKey())
    .addColumn("label", "text", (col) => col.notNull())
    .addColumn("sortOrder", "integer", (col) => col.notNull().defaultTo(0))
    .addColumn("isActive", "boolean", (col) => col.notNull().defaultTo(true))
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(new Date()))
    .execute();

  await db.schema
    .createTable("contentTopic")
    .addColumn("slug", "text", (col) => col.primaryKey())
    .addColumn("label", "text", (col) => col.notNull())
    .addColumn("primary", "text", (col) => col.notNull())
    .addColumn("isActive", "boolean", (col) => col.notNull().defaultTo(true))
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(new Date()))
    .execute();

  await db.schema
    .createIndex("contentTopic_primary_idx")
    .on("contentTopic")
    .column("primary")
    .execute();

  await db
    .insertInto("contentCategory" as never)
    .values(CATEGORIES as never)
    .execute();
  await db
    .insertInto("contentTopic" as never)
    .values(TOPICS as never)
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("contentTopic").execute();
  await db.schema.dropTable("contentCategory").execute();
}
