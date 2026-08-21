import type { Kysely } from "kysely";

// 0003 stored dateOfBirth as timestamptz, which shifts by the server/client's
// UTC offset (observed: entering 14/02/2002 in UTC+6 stored as 2002-02-13T18:00Z —
// correct instant, but wrong calendar date if ever read back with UTC date parts).
// A birth date has no meaningful time-of-day or timezone; store it as a plain
// `date` so Postgres keeps the calendar date exactly as entered, with no
// timezone-shift class of bug possible. No real user data exists yet — the
// only affected row was a test signup, deleted rather than backfilled.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("user")
    .alterColumn("dateOfBirth", (col) => col.setDataType("date"))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("user")
    .alterColumn("dateOfBirth", (col) => col.setDataType("timestamptz"))
    .execute();
}
