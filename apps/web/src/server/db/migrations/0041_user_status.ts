import { sql, type Kysely } from "kysely";

// Account suspension (founder's call, 2026-08-24) — the real backing for
// the admin Users screen's Status column. `status` is plain text
// ("active" | "suspended"), app-enforced like every other enum-like
// column here. A suspension records WHY, WHEN, and BY WHOM, so the
// decision is auditable and can be explained to the user.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("user")
    .addColumn("status", "text", (col) => col.notNull().defaultTo("active"))
    .addColumn("statusReason", "text")
    .addColumn("statusChangedAt", "timestamptz")
    .addColumn("statusChangedBy", "text")
    .execute();

  // Every Users-screen listing filters/sorts on this.
  await sql`create index "user_status_idx" on "user" ("status")`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`drop index if exists "user_status_idx"`.execute(db);
  await db.schema
    .alterTable("user")
    .dropColumn("status")
    .dropColumn("statusReason")
    .dropColumn("statusChangedAt")
    .dropColumn("statusChangedBy")
    .execute();
}
