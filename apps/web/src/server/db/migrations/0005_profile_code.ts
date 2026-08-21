import { sql, type Kysely } from "kysely";

// There's no user-chosen "username" concept in the product yet — the public
// profile-handle system (name-based slug, custom handle, whatever it ends up
// being) is a separate, later decision. What every signed-up user needs right
// now is just a unique internal identifier for their `profile` row, so we
// rename the column to `code` and generate it automatically (see the
// `databaseHooks.user.create.after` hook in src/server/auth.ts) instead of
// asking anyone to pick one. `profile` has zero real rows so far — nothing
// has ever written to it — so this is a safe rename, not a backfill.
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`create sequence profile_code_seq start with 100000 increment by 1`.execute(
    db,
  );

  await db.schema
    .alterTable("profile")
    .renameColumn("username", "code")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("profile")
    .renameColumn("code", "username")
    .execute();

  await sql`drop sequence profile_code_seq`.execute(db);
}
