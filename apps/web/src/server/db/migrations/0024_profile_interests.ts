import { sql } from "kysely";
import type { Kysely } from "kysely";

// Backs the Reader profile's interest/genre chips (see the mobile Reader
// profile design) — real, editable via Settings, not the onboarding
// interests picker's `localStorage`-only value (that flow is still
// unwired; see interests-form.tsx's own follow-up note). Not-null with an
// empty-array default so every read gets a plain `string[]`, never `null`.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("profile")
    .addColumn("interests", sql`text[]`, (col) => col.notNull().defaultTo(sql`'{}'::text[]`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").dropColumn("interests").execute();
}
