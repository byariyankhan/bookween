import type { Kysely } from "kysely";

// Set once, the moment staff approves a verification application (see
// POST /api/admin/verification/applications/[id]/decide) — this is what
// makes "Approve" real: it's what the future public verified badge and
// future publish-gating check will read from. Deliberately not wired into
// either of those in this pass (see the plan's explicit scope notes); this
// migration only makes the field itself real. No revoke path exists yet —
// once set, nothing in this codebase clears it back to null.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").addColumn("verifiedCategory", "text").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("profile").dropColumn("verifiedCategory").execute();
}
