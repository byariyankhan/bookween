import { sql, type Kysely } from "kysely";

// The DB-managed verification-category system (founder's model,
// 2026-08-25): categories are rows staff can edit from the admin panel —
// name, public label, meaning, criteria, active/applications-open — not
// a hard-coded list. Launch set is 14, deliberately extensible. Category
// identity is a stable slug; `profile.verifiedCategory` and
// `verificationApplication.category` now hold slugs (the only value ever
// present in either database was the old "Writer", mapped to "author").
const LAUNCH_CATEGORIES: Array<{
  slug: string;
  name: string;
  publicLabel: string;
  meaning: string;
  criteria: string;
  sortOrder: number;
}> = [
  {
    slug: "author",
    name: "Author",
    publicLabel: "Verified Author",
    meaning:
      "Bookween has reviewed this person's published books or substantial body of written work and confirmed their standing as an author. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "Published books, a substantial recognized body of written work, or an established authorial identity — with evidence such as publications, publisher pages, or a portfolio.",
    sortOrder: 1,
  },
  {
    slug: "journalist",
    name: "Journalist",
    publicLabel: "Verified Journalist",
    meaning:
      "Bookween has reviewed this person's journalistic work and confirmed their standing as a journalist. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "Bylines at recognized publications, press credentials, or a demonstrable record of professional reporting.",
    sortOrder: 2,
  },
  {
    slug: "researcher",
    name: "Researcher / Academic",
    publicLabel: "Verified Researcher",
    meaning:
      "Bookween has reviewed this person's research or academic standing and confirmed their credentials in their field. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "Peer-reviewed publications, an academic affiliation, an advanced degree in the field, or an established research record.",
    sortOrder: 3,
  },
  {
    slug: "educator",
    name: "Educator",
    publicLabel: "Verified Educator",
    meaning:
      "Bookween has reviewed this person's teaching background and confirmed their standing as an educator. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "A teaching position, teaching certification, or a demonstrable record of professional instruction.",
    sortOrder: 4,
  },
  {
    slug: "physician",
    name: "Physician / Medical Professional",
    publicLabel: "Verified Medical Professional",
    meaning:
      "Bookween has reviewed this person's medical credentials and confirmed their standing as a medical professional. Verification is not medical advice and not an endorsement of any individual article or opinion.",
    criteria:
      "A medical degree and current professional registration or license, or an equivalent recognized clinical credential.",
    sortOrder: 5,
  },
  {
    slug: "lawyer",
    name: "Lawyer",
    publicLabel: "Verified Lawyer",
    meaning:
      "Bookween has reviewed this person's legal credentials and confirmed their standing as a lawyer. Verification is not legal advice and not an endorsement of any individual article or opinion.",
    criteria: "A law degree and current bar membership or an equivalent recognized legal credential.",
    sortOrder: 6,
  },
  {
    slug: "business-leader",
    name: "Business Leader / Entrepreneur",
    publicLabel: "Verified Business Leader",
    meaning:
      "Bookween has reviewed this person's business background and confirmed their standing as a business leader or entrepreneur. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "A senior leadership role, a founded company, or a demonstrable record of significant business experience.",
    sortOrder: 7,
  },
  {
    slug: "engineer",
    name: "Engineer",
    publicLabel: "Verified Engineer",
    meaning:
      "Bookween has reviewed this person's engineering credentials and confirmed their standing as an engineer. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "An engineering degree, professional registration, or a demonstrable record of professional engineering work.",
    sortOrder: 8,
  },
  {
    slug: "software-developer",
    name: "Software Developer",
    publicLabel: "Verified Software Developer",
    meaning:
      "Bookween has reviewed this person's software work and confirmed their standing as a software developer. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "A demonstrable professional or open-source software record — employment, shipped products, or a substantial public portfolio.",
    sortOrder: 9,
  },
  {
    slug: "video-editor",
    name: "Video Editor",
    publicLabel: "Verified Video Editor",
    meaning:
      "Bookween has reviewed this person's editing work and confirmed their standing as a video editor. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "A professional editing portfolio, credited work, or a demonstrable record of client or studio editing.",
    sortOrder: 10,
  },
  {
    slug: "designer",
    name: "Designer",
    publicLabel: "Verified Designer",
    meaning:
      "Bookween has reviewed this person's design work and confirmed their standing as a designer. Verification is not an endorsement of any individual article or opinion.",
    criteria: "A professional design portfolio, credited work, or a demonstrable client record.",
    sortOrder: 11,
  },
  {
    slug: "photographer",
    name: "Photographer",
    publicLabel: "Verified Photographer",
    meaning:
      "Bookween has reviewed this person's photographic work and confirmed their standing as a photographer. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "A professional photography portfolio, published or exhibited work, or a demonstrable client record.",
    sortOrder: 12,
  },
  {
    slug: "filmmaker",
    name: "Filmmaker",
    publicLabel: "Verified Filmmaker",
    meaning:
      "Bookween has reviewed this person's film work and confirmed their standing as a filmmaker. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "Credited film or documentary work, festival selections, or a demonstrable production record.",
    sortOrder: 13,
  },
  {
    slug: "marketing",
    name: "Marketing / Media Professional",
    publicLabel: "Verified Media Professional",
    meaning:
      "Bookween has reviewed this person's marketing or media background and confirmed their professional standing. Verification is not an endorsement of any individual article or opinion.",
    criteria:
      "A professional marketing or media role, campaign portfolio, or a demonstrable industry record.",
    sortOrder: 14,
  },
];

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("verificationCategory")
    .addColumn("slug", "text", (col) => col.primaryKey())
    .addColumn("name", "text", (col) => col.notNull())
    .addColumn("publicLabel", "text", (col) => col.notNull())
    .addColumn("meaning", "text", (col) => col.notNull())
    .addColumn("criteria", "text", (col) => col.notNull())
    .addColumn("isActive", "boolean", (col) => col.notNull().defaultTo(true))
    .addColumn("applicationsOpen", "boolean", (col) => col.notNull().defaultTo(true))
    .addColumn("sortOrder", "integer", (col) => col.notNull().defaultTo(0))
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  for (const category of LAUNCH_CATEGORIES) {
    await sql`
      insert into "verificationCategory"
        (slug, name, "publicLabel", meaning, criteria, "sortOrder")
      values (${category.slug}, ${category.name}, ${category.publicLabel},
              ${category.meaning}, ${category.criteria}, ${category.sortOrder})
    `.execute(db);
  }

  // "Writer" is the only category value that has ever existed in either
  // database (checked in dev and production before writing this) — it
  // becomes the new "author" slug.
  await sql`update profile set "verifiedCategory" = 'author' where "verifiedCategory" = 'Writer'`.execute(db);
  await sql`update "verificationApplication" set category = 'author' where category = 'Writer'`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`update profile set "verifiedCategory" = 'Writer' where "verifiedCategory" = 'author'`.execute(db);
  await sql`update "verificationApplication" set category = 'Writer' where category = 'author'`.execute(db);
  await db.schema.dropTable("verificationCategory").execute();
}
