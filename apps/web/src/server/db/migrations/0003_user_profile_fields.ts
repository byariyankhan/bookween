import type { Kysely } from "kysely";

// Adds the fields collected on the signup form (auth-form.tsx) that Better-Auth's
// `user.additionalFields` config (src/server/auth.ts) now persists. Column names
// match Better-Auth's own camelCase convention for the `user` table (see 0000).
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("user")
    .addColumn("dateOfBirth", "timestamptz")
    .execute();

  await db.schema.alterTable("user").addColumn("gender", "text").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("user").dropColumn("gender").execute();
  await db.schema.alterTable("user").dropColumn("dateOfBirth").execute();
}
