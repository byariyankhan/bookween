import { sql, type Kysely } from "kysely";

// Topic-level feed controls — the reader's answer to "was this the kind
// of article you want more of?", asked at the one moment they actually
// know: the end of the article they just read.
//
// The Reach Engine already learns topics silently from reading history
// (HISTORY_BOOST over their top 5 read tags). This table is the EXPLICIT
// version of that signal — stronger, immediate, and reversible by the
// reader, because inference alone can never be argued with.
//
// Why a tag and not a post: 0048's feedPreference is per-(reader, post)
// and can only ever say something about one article — "show this again",
// "never this one". A reader who finishes a history piece is not forming
// an opinion about that piece; they are forming one about history. Per
// the founder's core taxonomy rule, topic tags are where personalization
// strength lives, so that is the grain this stores.
//
//   'more' → boost every article carrying this tag for this reader.
//   'less' → demote them. Deliberately NOT a hard filter: 'hidden' on a
//            post is a permanent no, but a topic the reader is cool on
//            should thin out, not vanish — tastes move, and an empty
//            feed is worse than an unwanted card (same reasoning as the
//            thin-catalog backfill in home-feed.ts).
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("feedTopicPreference")
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("tag", "text", (col) => col.notNull())
    .addColumn("state", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("feedTopicPreference_pkey", ["userId", "tag"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("feedTopicPreference").execute();
}
