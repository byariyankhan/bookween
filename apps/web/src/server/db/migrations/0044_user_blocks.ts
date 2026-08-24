import { sql, type Kysely } from "kysely";

// Blocking (founder, 2026-08-25): a user can block another from the
// message thread. A block is directional (blockerId blocked blockedId)
// but enforced BOTH ways for messaging — neither can message the other
// while a block exists in either direction. Text columns (user.id is
// text), composite PK against duplicate blocks.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable("userBlock")
    .addColumn("blockerId", "text", (col) => col.notNull())
    .addColumn("blockedId", "text", (col) => col.notNull())
    .addColumn("createdAt", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint("userBlock_pkey", ["blockerId", "blockedId"])
    .execute();

  // The "is either of us blocked by the other" lookup keys on both sides.
  await sql`create index "userBlock_blockedId_idx" on "userBlock" ("blockedId")`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("userBlock").execute();
}
