import { sql, type Kysely } from "kysely";

// Real comments for /article/[slug], replacing Codex's fixture-driven
// CommentSection data (see AI_HANDOFF.md). `parentId` is nullable and only
// ever points at a top-level comment — the UI enforces one level of nesting
// (a reply can't itself be replied to), so there's no need for a recursive
// structure here, just a single self-reference.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("comment")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("authorId", "text", (col) => col.notNull())
    .addColumn("parentId", "text")
    .addColumn("body", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updatedAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema.createIndex("comment_postId_idx").on("comment").column("postId").execute();
  await db.schema.createIndex("comment_parentId_idx").on("comment").column("parentId").execute();

  await db.schema
    .createTable("commentLike")
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("commentId", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("commentLike_pk", ["userId", "commentId"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("commentLike").execute();
  await db.schema.dropTable("comment").execute();
}
