import { sql, type Kysely } from "kysely";

// Phase A of the Reach Engine (reach-engine plan §01a): make post.language
// comparable to profile.languages.
//
// The editor historically stored display labels ("English", "Bengali" —
// its only two options), while reader profiles store lowercase ids from
// the 16-language list in src/lib/languages.ts. This migration:
//   1. maps every known label (all 16, defensively — not just the two the
//      old editor offered) to its lowercase id;
//   2. backfills NULL languages by script detection on the real title:
//      any Bengali-script character (U+0980–U+09FF) → 'bengali', else
//      'english'. Honest detection on real content, not a guess — the
//      site's entire corpus is Bengali/English today, and a post's title
//      is written in the post's language.
// Publishing requires a valid language id from here on (enforced in the
// publish route), so NULL cannot reappear on published posts.
export async function up(db: Kysely<unknown>): Promise<void> {
  const labelToId: Record<string, string> = {
    Bengali: "bengali",
    English: "english",
    Hindi: "hindi",
    Arabic: "arabic",
    Spanish: "spanish",
    French: "french",
    German: "german",
    Japanese: "japanese",
    Korean: "korean",
    Portuguese: "portuguese",
    Turkish: "turkish",
    Italian: "italian",
    Russian: "russian",
    Chinese: "chinese",
    Thai: "thai",
    Indonesian: "indonesian",
  };
  for (const [label, id] of Object.entries(labelToId)) {
    await sql`update "post" set "language" = ${id} where "language" = ${label}`.execute(db);
  }

  // Backfill published posts that never had a language. Bengali script
  // range in a regex class; anything else in today's corpus is English.
  await sql`
    update "post"
    set "language" = case when "title" ~ '[ঀ-৿]' then 'bengali' else 'english' end
    where "language" is null and "publishedAt" is not null
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  // Lossy either way; restoring the two old labels is enough to unwind.
  await sql`update "post" set "language" = 'Bengali' where "language" = 'bengali'`.execute(db);
  await sql`update "post" set "language" = 'English' where "language" = 'english'`.execute(db);
}
