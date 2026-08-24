import { sql, type Kysely } from "kysely";

// Reach Engine Phase C (plan §04/§05).
//
// postImpression — one row per (reader, post): how many times the feed has
// actually SHOWN this reader this card on screen (IntersectionObserver-
// reported, batched). Each unclicked show fades the post's score for that
// reader (×0.6); 4+ shows rests it for 14 days. Rows expire after 90 days
// (cleanup happens during score refresh — they only matter while the fade
// window is open). Impressions only ever suppress content for the
// reporting reader — they carry zero global reach weight, by design.
//
// feedPreference — the reader's explicit controls:
//   'hidden'  → "Not interested": never show this post on their home again.
//   'restore' → "Show this again": overrides the read-rest window.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("postImpression")
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("count", "integer", (col) => col.notNull().defaultTo(1))
    .addColumn("lastShownAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("postImpression_pkey", ["userId", "postId"])
    .execute();

  await db.schema
    .createTable("feedPreference")
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("state", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("feedPreference_pkey", ["userId", "postId"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("postImpression").execute();
  await db.schema.dropTable("feedPreference").execute();
}
