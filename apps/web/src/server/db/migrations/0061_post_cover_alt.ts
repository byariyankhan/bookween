import { Kysely, sql } from "kysely";

// 06.08 (Cover Image & Alt Text) gives the cover a real alt-text field, and
// 06.12 lists "Cover alt text missing" as a reason publishing is blocked.
// Until now the site had no alt field anywhere — covers were described by a
// title-derived string generated at render time, which is a filename, not a
// description of the picture. A blind reader got the headline twice.
//
// Nullable: every article published before this has no alt text, and the
// publish gate only asks for it on an article that actually has a cover.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").addColumn("coverImageAlt", "text").execute();
  await sql`comment on column "post"."coverImageAlt" is 'Writer-authored description of the cover image (Figma 06.08). Required to publish when coverImageUrl is set.'`.execute(
    db,
  );
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").dropColumn("coverImageAlt").execute();
}
