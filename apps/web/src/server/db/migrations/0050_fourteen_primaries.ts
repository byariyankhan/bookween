import { sql, type Kysely } from "kysely";

// Remaps 0049's interim 10 primary slugs onto the founder's canonical 14
// primary categories (spec delivered mid-build, 2026-08-25 — see
// src/lib/taxonomy.ts). Topic slugs from 0049 all still exist in the new
// taxonomy, so post.topicTags and profile.interests need no changes; only
// the primary slug (and its display-label mirror in categoryTags) moves.
export async function up(db: Kysely<unknown>): Promise<void> {
  const remap: Record<string, { slug: string; label: string }> = {
    literature: { slug: "arts-literature", label: "Arts & Literature" },
    technology: { slug: "technology", label: "Technology" },
    personal: { slug: "food-lifestyle", label: "Food & Lifestyle" },
    philosophy: { slug: "religion-philosophy", label: "Religion & Philosophy" },
    culture: { slug: "society-culture", label: "Society & Culture" },
    science: { slug: "science-nature", label: "Science & Nature" },
    business: { slug: "business-economy", label: "Business & Economy" },
    health: { slug: "health-psychology", label: "Health & Psychology" },
    travel: { slug: "food-lifestyle", label: "Food & Lifestyle" },
    politics: { slug: "politics-governance", label: "Politics & Governance" },
  };
  for (const [oldSlug, next] of Object.entries(remap)) {
    await sql`
      update "post"
      set "primaryCategory" = ${next.slug},
          "categoryTags" = ${sql.lit(`{"${next.label}"}`)}::text[]
      where "primaryCategory" = ${oldSlug}
    `.execute(db);
  }
}

export async function down(_db: Kysely<unknown>): Promise<void> {
  // The 10→14 mapping is not uniquely reversible (personal and travel both
  // became food-lifestyle); a rollback keeps the 14-scheme values.
}
