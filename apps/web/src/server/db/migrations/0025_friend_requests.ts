import { sql } from "kysely";
import type { Kysely } from "kysely";

// Backs the real Add Friend / Message action on the Reader profile
// (previously UI-only, honestly reporting "not available yet" — see
// add-friend-button.tsx). One row per unordered pair, keyed by who sent
// the request first; `status` flips to 'accepted' in place rather than
// inserting a second row, so a pair only ever has one row regardless of
// direction. No FK constraints, matching `follow`'s existing convention
// (0001_app_schema.ts) — this app has never constrained user-id columns
// with a real foreign key.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("friendRequest")
    .addColumn("requesterId", "text", (col) => col.notNull())
    .addColumn("addresseeId", "text", (col) => col.notNull())
    .addColumn("status", "text", (col) => col.notNull().defaultTo("pending"))
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("respondedAt", "timestamptz")
    .addPrimaryKeyConstraint("friendRequest_pkey", ["requesterId", "addresseeId"])
    .execute();

  // Looking up "is there a pending/accepted row where I'm the addressee"
  // (the reverse-direction half of every status check) doesn't hit the
  // primary key's leading column, so it needs its own index.
  await db.schema
    .createIndex("friendRequest_addresseeId_idx")
    .on("friendRequest")
    .column("addresseeId")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("friendRequest").execute();
}
