import { sql } from "kysely";
import type { Kysely } from "kysely";

// Real backing for the article/comment report flows (previously honest
// UI-only "not available yet"). `targetType`/`reason`/`status` are plain
// text enforced in application code, this schema's convention. The partial
// unique index makes "one open report per reporter per target" a real DB
// guarantee — a duplicate submit conflicts instead of double-filing.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("report")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("reporterId", "text", (col) => col.notNull())
    .addColumn("targetType", "text", (col) => col.notNull())
    .addColumn("targetId", "text", (col) => col.notNull())
    .addColumn("reason", "text", (col) => col.notNull())
    .addColumn("details", "text", (col) => col.notNull())
    .addColumn("status", "text", (col) => col.notNull().defaultTo("open"))
    .addColumn("resolverId", "text")
    .addColumn("resolvedAt", "timestamptz")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await sql`
    create unique index "report_open_unique_idx"
    on "report" ("reporterId", "targetType", "targetId")
    where status = 'open'
  `.execute(db);

  await db.schema
    .createIndex("report_status_idx")
    .on("report")
    .columns(["status", "createdAt"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("report").execute();
}
