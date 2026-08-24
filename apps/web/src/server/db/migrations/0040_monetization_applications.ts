import { sql, type Kysely } from "kysely";

// The real monetization-application flow (founder's spec, 2026-08-24):
// a writer applies, their progress toward the thresholds is tracked, and
// once the requirements are met the application is reviewed MANUALLY by
// staff in the admin panel — approval (profile.monetizedAt set) is what
// opens the earnings dashboard, not the thresholds alone. Mirrors the
// verificationApplication table's conventions: text columns (user.id is
// text — never uuid), app-enforced status values, and a partial unique
// index guaranteeing at most one pending application per user at the
// database level.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("monetizationApplication")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("status", "text", (col) => col.notNull().defaultTo("pending"))
    .addColumn("reviewerId", "text")
    .addColumn("reviewedAt", "timestamptz")
    .addColumn("decisionReason", "text")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await sql`
    create unique index "monetizationApplication_one_pending_per_user"
    on "monetizationApplication" ("userId")
    where status = 'pending'
  `.execute(db);

  await db.schema.alterTable("profile").addColumn("monetizedAt", "timestamptz").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").dropColumn("monetizedAt").execute();
  await db.schema.dropTable("monetizationApplication").execute();
}
