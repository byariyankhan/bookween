import { Kysely, sql } from "kysely";

// 11.03 / 11.04 Change Email. One pending change per account — asking for
// a second one replaces the first, so a code that was never used cannot
// still complete a change the owner has since changed their mind about.
//
// The code is stored HASHED. A pending email change is a takeover in one
// step for anyone who can read this table, and the row lives long enough
// (15 minutes) to matter.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("emailChangeRequest")
    .addColumn("userId", "text", (col) => col.primaryKey())
    .addColumn("newEmail", "text", (col) => col.notNull())
    .addColumn("codeHash", "text", (col) => col.notNull())
    .addColumn("expiresAt", "timestamptz", (col) => col.notNull())
    // Spent attempts, so a six-digit guess cannot be brute-forced against
    // a row that sits there for a quarter of an hour.
    .addColumn("attempts", "integer", (col) => col.notNull().defaultTo(0))
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("emailChangeRequest").execute();
}
