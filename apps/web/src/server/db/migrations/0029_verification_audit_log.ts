import { sql } from "kysely";
import type { Kysely } from "kysely";

// Append-only trail for the verification review flow — never updated or
// deleted by application code, only inserted. `applicationId` is nullable
// because a couple of event kinds don't have one yet at the time they're
// logged (a document upload before its application exists; a denied staff
// access attempt against a route that never resolves an application id).
// `action` is plain text (matching this table's usual enum-as-text
// convention): "submitted" | "document_uploaded" | "document_viewed" |
// "approved" | "rejected" | "access_denied".
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("verificationAuditLog")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("applicationId", "text")
    .addColumn("actorId", "text", (col) => col.notNull())
    .addColumn("action", "text", (col) => col.notNull())
    .addColumn("detail", "text")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("verificationAuditLog_applicationId_idx")
    .on("verificationAuditLog")
    .column("applicationId")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("verificationAuditLog").execute();
}
