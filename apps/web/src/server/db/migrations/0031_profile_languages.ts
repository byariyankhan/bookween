import { sql } from "kysely";
import type { Kysely } from "kysely";

// Backs the onboarding language picker (previously `localStorage`-only —
// see languages.ts and language-form.tsx's history) now that it's real.
// Not-null with an empty-array default, same shape as profile.interests
// (0024_profile_interests.ts).
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("profile")
    .addColumn("languages", sql`text[]`, (col) => col.notNull().defaultTo(sql`'{}'::text[]`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").dropColumn("languages").execute();
}
