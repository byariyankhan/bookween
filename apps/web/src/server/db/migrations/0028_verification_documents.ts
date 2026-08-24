import { sql } from "kysely";
import type { Kysely } from "kysely";

// One row per uploaded verification document. `applicationId` starts null
// (a document is uploaded before the application it belongs to exists —
// see POST /api/verification/documents) and gets set once attached by
// POST /api/verification/applications. `uploaderId` is the real ownership
// anchor: the applications endpoint verifies every referenced document was
// uploaded by the same session user and isn't already attached to another
// application, before attaching it — without this column that check would
// be impossible, and a user could reference someone else's already-uploaded
// document by guessing its id. `contentType` is the server-verified type
// (checked against the file's actual magic bytes, not the client-claimed
// MIME type — see the upload route), not user input.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("verificationDocument")
    .addColumn("id", "text", (col) => col.primaryKey())
    .addColumn("applicationId", "text")
    .addColumn("uploaderId", "text", (col) => col.notNull())
    .addColumn("storageKey", "text", (col) => col.notNull())
    .addColumn("fileName", "text", (col) => col.notNull())
    .addColumn("contentType", "text", (col) => col.notNull())
    .addColumn("byteSize", "integer", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("verificationDocument_applicationId_idx")
    .on("verificationDocument")
    .column("applicationId")
    .execute();

  await db.schema
    .createIndex("verificationDocument_uploaderId_idx")
    .on("verificationDocument")
    .column("uploaderId")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("verificationDocument").execute();
}
