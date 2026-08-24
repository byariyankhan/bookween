import { sql } from "kysely";
import type { Kysely } from "kysely";

// Real backing for /help/request-feature and /help/report-problem
// (previously a fake success screen and a mailto: link respectively).
// `type` is "feature" | "problem", `status` "open" | "closed" — plain text
// enforced in application code, this schema's convention.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("supportTicket")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("type", "text", (col) => col.notNull())
    .addColumn("message", "text", (col) => col.notNull())
    .addColumn("status", "text", (col) => col.notNull().defaultTo("open"))
    .addColumn("resolverId", "text")
    .addColumn("resolvedAt", "timestamptz")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("support_ticket_status_idx")
    .on("supportTicket")
    .columns(["status", "createdAt"])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("supportTicket").execute();
}
