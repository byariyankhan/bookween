import type { Kysely } from "kysely";

// 0001 created profile/follow/post with snake_case columns (user_id,
// follower_id, ...), but every Better-Auth table (0000) uses literal
// camelCase column names (userId, createdAt, ...) with no translation
// plugin on the shared Kysely instance — and schema.ts's ProfileTable/
// FollowTable/PostTable interfaces were already written assuming camelCase
// to match. That mismatch sat latent because nothing ever wrote to these
// three tables until the profile-code signup hook (src/server/auth.ts) did,
// and immediately hit `column "userId" of relation "profile" does not
// exist`. All three tables have zero real rows, so renaming in place is
// safe — no backfill needed.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("profile")
    .renameColumn("user_id", "userId")
    .execute();
  await db.schema
    .alterTable("profile")
    .renameColumn("created_at", "createdAt")
    .execute();

  await db.schema
    .alterTable("follow")
    .renameColumn("follower_id", "followerId")
    .execute();
  await db.schema
    .alterTable("follow")
    .renameColumn("following_id", "followingId")
    .execute();
  await db.schema
    .alterTable("follow")
    .renameColumn("created_at", "createdAt")
    .execute();

  await db.schema
    .alterTable("post")
    .renameColumn("author_id", "authorId")
    .execute();
  await db.schema
    .alterTable("post")
    .renameColumn("published_at", "publishedAt")
    .execute();
  await db.schema
    .alterTable("post")
    .renameColumn("created_at", "createdAt")
    .execute();
  await db.schema
    .alterTable("post")
    .renameColumn("updated_at", "updatedAt")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("post")
    .renameColumn("updatedAt", "updated_at")
    .execute();
  await db.schema
    .alterTable("post")
    .renameColumn("publishedAt", "published_at")
    .execute();
  await db.schema
    .alterTable("post")
    .renameColumn("createdAt", "created_at")
    .execute();
  await db.schema
    .alterTable("post")
    .renameColumn("authorId", "author_id")
    .execute();

  await db.schema
    .alterTable("follow")
    .renameColumn("createdAt", "created_at")
    .execute();
  await db.schema
    .alterTable("follow")
    .renameColumn("followingId", "following_id")
    .execute();
  await db.schema
    .alterTable("follow")
    .renameColumn("followerId", "follower_id")
    .execute();

  await db.schema
    .alterTable("profile")
    .renameColumn("createdAt", "created_at")
    .execute();
  await db.schema
    .alterTable("profile")
    .renameColumn("userId", "user_id")
    .execute();
}
