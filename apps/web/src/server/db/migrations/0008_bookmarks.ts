import { sql, type Kysely } from "kysely";

// Real bookmarks, replacing the bookmarks page's fixture data (see
// AI_HANDOFF.md). Deliberately no folder-to-bookmark assignment yet — there's
// no UI anywhere to set it (the fixture just seeded folderIds statically),
// so a bookmark just belongs to "All" for now; folders persist, but
// assigning a bookmark to one is a separate, later piece of work.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("bookmark")
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("bookmark_pk", ["userId", "postId"])
    .execute();

  await db.schema
    .createTable("bookmarkFolder")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("name", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("bookmarkFolder_userId_idx")
    .on("bookmarkFolder")
    .column("userId")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("bookmarkFolder").execute();
  await db.schema.dropTable("bookmark").execute();
}
