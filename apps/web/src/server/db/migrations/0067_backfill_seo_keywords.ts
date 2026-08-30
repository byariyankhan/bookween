import { sql, type Kysely } from "kysely";
import { extractKeywords } from "../../../lib/seo";
import { extractZones } from "../../../lib/tiptap-content";

// Automatic SEO keywords (2026-08-30) shipped with the publish route, which
// only fills the field for articles published from that point on. Everything
// already live would have kept an empty `keywords` array until its author
// happened to republish it — so the same derivation runs once here, over the
// articles that are already public.
//
// Only rows with NO keywords are touched: a writer who typed their own is the
// authority on their article, and this migration must never overwrite that.
//
// This imports the live extractor rather than inlining a frozen copy. The
// coupling is deliberate and visible: `lib/seo.ts` is in the same tsconfig,
// so a change to its signature fails `tsc` in CI rather than breaking this
// migration silently. Relative imports, not `@/` — migrations run under tsx
// through the Kysely file provider, not through Next's path aliases.
type PostRow = {
  id: string;
  title: string;
  subtitle: string | null;
  content: unknown;
  primaryCategory: string | null;
  topicTags: string[];
};

const BATCH_SIZE = 200;

export async function up(db: Kysely<unknown>): Promise<void> {
  const labels = new Map<string, string>();
  for (const table of ["contentCategory", "contentTopic"] as const) {
    const rows = await sql<{ slug: string; label: string }>`
      select "slug", "label" from ${sql.table(table)}
    `.execute(db);
    for (const row of rows.rows) labels.set(row.slug, row.label);
  }

  let offset = 0;
  let updated = 0;

  while (true) {
    const batch = await sql<PostRow>`
      select "id", "title", "subtitle", "content", "primaryCategory", "topicTags"
      from "post"
      where "publishedAt" is not null
        and coalesce(array_length("keywords", 1), 0) = 0
      order by "id"
      limit ${BATCH_SIZE} offset ${offset}
    `.execute(db);

    if (batch.rows.length === 0) break;
    offset += batch.rows.length;

    for (const post of batch.rows) {
      const zones = extractZones(post.content);
      const taxonomyLabels = [post.primaryCategory, ...(post.topicTags ?? [])]
        .map((slug) => (slug ? labels.get(slug) : undefined))
        .filter((label): label is string => Boolean(label));

      const keywords = extractKeywords({
        title: post.title,
        subtitle: post.subtitle,
        headings: zones.headings,
        lead: zones.lead,
        body: zones.body,
        taxonomyLabels,
      });

      // An article too short to yield anything keeps its empty array rather
      // than being filled with something the text does not support.
      if (keywords.length === 0) continue;

      await sql`
        update "post" set "keywords" = ${sql.val(keywords)}::text[] where "id" = ${post.id}
      `.execute(db);
      updated += 1;
    }
  }

  console.log(`0067: filled keywords for ${updated} published article(s)`);
}

// Deliberately a no-op. Down would have to distinguish keywords this
// migration wrote from keywords a writer typed afterwards, and it cannot —
// clearing the column would destroy the second kind.
export async function down(): Promise<void> {}
