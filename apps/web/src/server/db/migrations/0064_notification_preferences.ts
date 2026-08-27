import { Kysely, sql } from "kysely";

// 11.08 Notification Settings. What a reader has switched OFF, rather than
// what they have on: an empty array is the default, so every existing
// account keeps getting everything, and a notification type added later is
// on for everyone until someone turns it off.
//
// A text[] rather than a column per type, for the same reason: adding
// "someone mentioned you" should not need a migration. The list of types
// that may appear here is app-side (lib/notification-prefs.ts), and it is
// deliberately shorter than the full type union — a verification decision
// or a moderation outcome is not something an account can silence.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("profile")
    .addColumn("mutedNotificationTypes", sql`text[]`, (col) =>
      col.notNull().defaultTo(sql`'{}'::text[]`),
    )
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").dropColumn("mutedNotificationTypes").execute();
}
