import { sql, type Kysely } from "kysely";

// The feed learns from what the reader DOES, not from what they were
// asked (founder's call, 2026-09-07). Two halves:
//
// 1. postShare — the one engagement act this app never recorded. Sharing
//    is the strongest positive signal a reader gives: liking costs a tap,
//    but putting an article in front of someone you know puts your own
//    judgement behind it. One row per (reader, post) — sharing the same
//    piece twice is not twice the evidence.
//
// 2. feedPreference is DROPPED. It backed the two controls that asked the
//    reader to state a preference in words — the card's "Not interested"
//    (state 'hidden') and the article's "Show again" (state 'restore').
//    Both are removed: every signal they collected is one the reader was
//    already giving by reading, liking, saving, commenting, sharing or
//    disliking, and a control that asks for what behaviour already says is
//    a question with a cost and no answer. What it protected is not lost —
//    read-rest, impression-rest and the hard language filter are all
//    untouched; only the two manual overrides on top of them go.
//
//    This discards the stored hides/restores. They are inert the moment
//    nothing reads them, and down() restores the table's shape but not
//    those rows — a hide is a per-reader preference for a feature that no
//    longer exists, not content.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("postShare")
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("postShare_pkey", ["userId", "postId"])
    .execute();

  // Affinity reads a reader's whole engagement history on every feed
  // request, so every source table needs to answer "this reader's rows,
  // newest first" cheaply. The others already have their reader column
  // leading a primary key; postShare's PK above covers it too.
  await db.schema
    .createIndex("postShare_userId_createdAt_idx")
    .on("postShare")
    .columns(["userId", "createdAt"])
    .execute();

  // And the other direction: refreshScores counts a post's shares in the
  // same lateral-join shape it already uses for likes and bookmarks, which
  // reads by postId — the far side of the PK above.
  await db.schema
    .createIndex("postShare_postId_idx")
    .on("postShare")
    .column("postId")
    .execute();

  await db.schema.dropTable("feedPreference").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("feedPreference")
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("postId", "uuid", (col) => col.notNull())
    .addColumn("state", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("feedPreference_pkey", ["userId", "postId"])
    .execute();

  await db.schema.dropTable("postShare").execute();
}
