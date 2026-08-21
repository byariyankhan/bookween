import { sql, type Kysely } from "kysely";

// One row per (post, user) — a real like/dislike is exclusive per person,
// so switching between them (or clearing it) is just an upsert/delete on
// this composite PK, same shape as `postView`. `post.likeCount` stays the
// fast, denormalized number every card/page actually reads; this table is
// only ever touched by the reaction endpoint itself and to look up the
// current user's own reaction when rendering an article. Dislikes aren't
// shown as a public count (matching the supplied design reference, which
// only ever shows a like count), so there's no `dislikeCount` column.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("postReaction")
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("value", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("postReaction_pk", ["postId", "userId"])
    .execute();

  await db.schema
    .alterTable("post")
    .addColumn("likeCount", "integer", (col) => col.notNull().defaultTo(0))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("post").dropColumn("likeCount").execute();
  await db.schema.dropTable("postReaction").execute();
}
