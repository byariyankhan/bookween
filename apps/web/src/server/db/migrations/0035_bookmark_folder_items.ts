import { sql } from "kysely";
import type { Kysely } from "kysely";

// Bookmark-to-folder membership — the junction the original bookmarks
// build deliberately skipped ("no UI to set it yet"). A bookmark can live
// in any number of the owner's folders; one row per (folder, post).
// `userId` is denormalized for cheap ownership checks.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("bookmarkFolderItem")
    .addColumn("folderId", "text", (col) => col.notNull())
    .addColumn("postId", "text", (col) => col.notNull())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("bookmark_folder_item_pk", ["folderId", "postId"])
    .execute();

  await db.schema
    .createIndex("bookmark_folder_item_user_idx")
    .on("bookmarkFolderItem")
    .columns(["userId", "postId"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("bookmarkFolderItem").execute();
}
