import { sql } from "kysely";
import type { Kysely } from "kysely";

// Real backing for the previously UI-only author-verification application
// flow (see AI_HANDOFF.md's many "Claude backend follow-up" notes on
// verify-author-*.tsx). `status`/`category` are plain `text`, matching this
// table's own established convention (e.g. `friendRequest.status`) of
// enforcing literal-union values in application code, not a DB check
// constraint. `id` is generated in application code via `uuidv7()`, same as
// every other app-owned table with a standalone id (`notification`,
// `comment`).
//
// The partial unique index is the real guarantee behind "at most one active
// application per user at a time" — the application-code check alone
// (select-then-insert) has a race window two concurrent submits could slip
// through; the index makes a second concurrent pending row a real, atomic
// impossibility instead of just an unlikely one.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("verificationApplication")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("userId", "text", (col) => col.notNull())
    .addColumn("category", "text", (col) => col.notNull())
    .addColumn("notes", "text", (col) => col.notNull())
    .addColumn("status", "text", (col) => col.notNull().defaultTo("pending"))
    .addColumn("reviewerId", "text")
    .addColumn("reviewedAt", "timestamptz")
    .addColumn("decisionReason", "text")
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("verificationApplication_userId_idx")
    .on("verificationApplication")
    .column("userId")
    .execute();

  await db.schema
    .createIndex("verificationApplication_pending_unique")
    .on("verificationApplication")
    .column("userId")
    .where(sql.ref("status"), "=", "pending")
    .unique()
    .execute();

  await db.schema
    .createIndex("verificationApplication_status_idx")
    .on("verificationApplication")
    .column("status")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("verificationApplication").execute();
}
