import type { Kysely } from "kysely";

// Removes the legacy `user.role` column ("user" | "staff") added by
// 0026_user_role.ts. That column WAS dashboard access before the
// 0052_admin_auth.ts rebuild; since then the dashboard runs on its own
// adminUser/adminSession identity system with zero links to site accounts,
// and by the time this migration ships nothing in the codebase reads or
// writes `role` anymore (the admin Users page, listAdminUsers, and the
// suspend route's staff carve-out all dropped it first, in the deploy
// before this one — so the drop can never race a query against the
// column). Site accounts have no role concept: Reader/Writer is derived
// from profile.verifiedCategory, and dashboard people will be managed by
// a separate Team & Access system.
//
// On a brand-new database the chain still replays 0026 (applied
// migrations stay frozen), which creates the column and seeds the
// founder's account as 'staff'; this migration then drops it a moment
// later — the standard supersede pattern.
//
// In Postgres DROP COLUMN is an instant catalog change (no table
// rewrite), safe against the running container.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("user").dropColumn("role").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  // Restores the column shape only. The one real 'staff' marker (the
  // founder's site account) is deliberately NOT restored — it encoded
  // nothing by the time `up` ran, so there is no state to bring back.
  await db.schema
    .alterTable("user")
    .addColumn("role", "text", (col) => col.notNull().defaultTo("user"))
    .execute();
}
