import { sql } from "kysely";
import { db } from "@/server/db/client";
import { LEGACY_CATEGORY_TO_PRIMARY, LEGACY_INTEREST_TO_TOPIC } from "@/lib/taxonomy";

// The DB-backed content taxonomy (0055) — the ONE source of truth for what
// the pickers offer and what validation accepts, replacing the code lists
// in lib/taxonomy.ts (which keep only display fallbacks + legacy maps).
// Slug-to-slug matching (feed personalization, articleMatchTags) needs no
// list at all, so it is untouched by any edit here.

export type TaxonomyCategory = { slug: string; label: string };
export type TaxonomyTopic = { slug: string; label: string; primary: string };

// Active-only, in founder order — what the editor pickers, the interests
// pickers, and validation all read. Two tiny indexed reads per call.
export async function getActiveTaxonomy(): Promise<{
  categories: TaxonomyCategory[];
  topics: TaxonomyTopic[];
}> {
  const [categories, topics] = await Promise.all([
    db
      .selectFrom("contentCategory")
      .select(["slug", "label"])
      .where("isActive", "=", true)
      .orderBy("sortOrder", "asc")
      .orderBy("label", "asc")
      .execute(),
    db
      .selectFrom("contentTopic")
      .select(["slug", "label", "primary"])
      .where("isActive", "=", true)
      .orderBy("label", "asc")
      .execute(),
  ]);
  return { categories, topics };
}

// slug → label for BOTH categories and topics (all rows, active or not —
// display should keep resolving a label for content that already carries a
// since-deactivated slug).
export async function getTaxonomyLabelMap(): Promise<Map<string, string>> {
  const [categories, topics] = await Promise.all([
    db.selectFrom("contentCategory").select(["slug", "label"]).execute(),
    db.selectFrom("contentTopic").select(["slug", "label"]).execute(),
  ]);
  const map = new Map<string, string>();
  for (const topic of topics) map.set(topic.slug, topic.label);
  for (const category of categories) map.set(category.slug, category.label);
  return map;
}

// Resolve whatever the editor sent as a primary category — an active slug,
// a legacy display label, or a legacy slug — to an active category, or
// null. Same tolerance the old code-level resolver had, now against the
// live table.
export async function resolveActivePrimary(
  raw: string | null,
): Promise<{ slug: string; label: string } | null> {
  if (!raw) return null;
  const candidate = LEGACY_CATEGORY_TO_PRIMARY[raw] ?? raw;
  const bySlug = await db
    .selectFrom("contentCategory")
    .select(["slug", "label"])
    .where("slug", "=", candidate)
    .where("isActive", "=", true)
    .executeTakeFirst();
  if (bySlug) return bySlug;
  // Pre-taxonomy drafts (and the publish route's categoryTags fallback)
  // carry the DISPLAY label, not the slug — match it case-insensitively
  // against the live rows so those drafts stay publishable.
  const byLabel = await db
    .selectFrom("contentCategory")
    .select(["slug", "label"])
    .where(sql<boolean>`lower("label") = ${raw.toLowerCase()}`)
    .where("isActive", "=", true)
    .executeTakeFirst();
  return byLabel ?? null;
}

// Keep only the requested topic slugs that are active AND belong to the
// given primary — the same rule the pickers enforce, re-checked
// server-side so a stale or hostile client can't attach off-category tags.
export async function filterActiveTopicsOf(primary: string, requested: string[]): Promise<string[]> {
  if (requested.length === 0) return [];
  const rows = await db
    .selectFrom("contentTopic")
    .select("slug")
    .where("slug", "in", requested)
    .where("primary", "=", primary)
    .where("isActive", "=", true)
    .execute();
  const valid = new Set(rows.map((row) => row.slug));
  return requested.filter((slug) => valid.has(slug));
}

// Reader-interest normalization against the live taxonomy: interests are
// primary-category slugs (founder's call); topic slugs upgrade to their
// primary; pre-taxonomy display labels resolve through the legacy maps.
export async function normalizeInterests(values: string[]): Promise<string[] | null> {
  const [categories, topics] = await Promise.all([
    db.selectFrom("contentCategory").select(["slug"]).where("isActive", "=", true).execute(),
    db.selectFrom("contentTopic").select(["slug", "primary"]).execute(),
  ]);
  const activePrimaries = new Set(categories.map((row) => row.slug));
  const topicToPrimary = new Map(topics.map((row) => [row.slug, row.primary]));

  const resolved: string[] = [];
  for (const value of values) {
    let slug: string | null = null;
    if (activePrimaries.has(value)) slug = value;
    else if (topicToPrimary.has(value)) slug = topicToPrimary.get(value) ?? null;
    else {
      const legacyTopic = LEGACY_INTEREST_TO_TOPIC[value];
      if (legacyTopic) slug = topicToPrimary.get(legacyTopic) ?? null;
      else if (LEGACY_CATEGORY_TO_PRIMARY[value]) slug = LEGACY_CATEGORY_TO_PRIMARY[value];
    }
    if (!slug || !activePrimaries.has(slug)) return null;
    if (!resolved.includes(slug)) resolved.push(slug);
  }
  return resolved;
}

// ─── Admin management (the /admin/categories screen) ────────────────────

export type AdminTaxonomyCategory = TaxonomyCategory & {
  sortOrder: number;
  isActive: boolean;
  postCount: number;
  topicCount: number;
};
export type AdminTaxonomyTopic = TaxonomyTopic & {
  isActive: boolean;
  postCount: number;
};

export async function getTaxonomyForAdmin(): Promise<{
  categories: AdminTaxonomyCategory[];
  topics: AdminTaxonomyTopic[];
}> {
  const [categories, topics] = await Promise.all([
    db
      .selectFrom("contentCategory")
      .select((eb) => [
        "slug",
        "label",
        "sortOrder",
        "isActive",
        eb
          .selectFrom("post")
          .select((inner) => inner.fn.countAll<string>().as("c"))
          .whereRef("post.primaryCategory", "=", "contentCategory.slug")
          .where("post.publishedAt", "is not", null)
          .as("postCount"),
        eb
          .selectFrom("contentTopic")
          .select((inner) => inner.fn.countAll<string>().as("c"))
          .whereRef("contentTopic.primary", "=", "contentCategory.slug")
          .as("topicCount"),
      ])
      .orderBy("sortOrder", "asc")
      .orderBy("label", "asc")
      .execute(),
    db
      .selectFrom("contentTopic")
      .select((eb) => [
        "slug",
        "label",
        "primary",
        "isActive",
        eb
          .selectFrom("post")
          .select((inner) => inner.fn.countAll<string>().as("c"))
          .where("post.publishedAt", "is not", null)
          .whereRef(sql`"contentTopic"."slug"`, "=", sql`any("post"."topicTags")`)
          .as("postCount"),
      ])
      .orderBy("primary", "asc")
      .orderBy("label", "asc")
      .execute(),
  ]);

  return {
    categories: categories.map((row) => ({
      slug: row.slug,
      label: row.label,
      sortOrder: row.sortOrder,
      isActive: row.isActive,
      postCount: Number(row.postCount ?? 0),
      topicCount: Number(row.topicCount ?? 0),
    })),
    topics: topics.map((row) => ({
      slug: row.slug,
      label: row.label,
      primary: row.primary,
      isActive: row.isActive,
      postCount: Number(row.postCount ?? 0),
    })),
  };
}

// Slug rules for founder-created rows: lowercase kebab, stable forever.
export function slugify(label: string): string {
  return label
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
