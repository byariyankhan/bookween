import { sql, type Kysely } from "kysely";

// The canonical hierarchical taxonomy (founder's spec — see
// src/lib/taxonomy.ts):
//   post.primaryCategory  — one broad slug (diversity caps, displayed topic)
//   post.topicTags        — canonical fine-grained topic slugs (matching)
//   profile.interests     — migrated in place from display labels to the
//                           SAME canonical topic slugs
// Backfill is defensive and lossless:
//   - primaryCategory from the old categoryTags[0] display label;
//   - topicTags seeded with the primary slug when a same-named broad topic
//     exists, so every existing article keeps matching readers with the
//     corresponding broad interest;
//   - old categoryTags column stays (mirrors [primary label]) so display
//     surfaces keep working during the transition.
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`alter table "post" add column "primaryCategory" text`.execute(db);
  await sql`alter table "post" add column "topicTags" text[] not null default '{}'`.execute(db);

  const labelToPrimary: Record<string, string> = {
    Literature: "literature",
    Technology: "technology",
    Personal: "personal",
    Philosophy: "philosophy",
    Culture: "culture",
    Science: "science",
    Business: "business",
    Health: "health",
    Travel: "travel",
    Politics: "politics",
  };
  // Broad topics that share their primary's slug — seed topicTags with
  // these so old articles still match broad interests.
  const broadTopics = new Set([
    "technology",
    "science",
    "business",
    "travel",
    "politics",
    "philosophy",
  ]);
  for (const [label, slug] of Object.entries(labelToPrimary)) {
    await sql`
      update "post"
      set "primaryCategory" = ${slug},
          "topicTags" = ${broadTopics.has(slug) ? sql.lit(`{${slug}}`) : sql.lit("{}")}::text[]
      where "categoryTags"[1] = ${label} and "primaryCategory" is null
    `.execute(db);
  }

  // Reader interests: display labels → canonical topic slugs, in place.
  const interestToTopic: Record<string, string> = {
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
  for (const [label, slug] of Object.entries(interestToTopic)) {
    await sql`
      update "profile"
      set "interests" = array_replace("interests", ${label}, ${slug})
      where ${label} = any("interests")
    `.execute(db);
  }
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`alter table "post" drop column "primaryCategory"`.execute(db);
  await sql`alter table "post" drop column "topicTags"`.execute(db);
  // interests slug→label reversal intentionally not implemented — lossy
  // only in cosmetics, and no forward code depends on the old labels.
}
