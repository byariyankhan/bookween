import { sql } from "kysely";
import type { Kysely } from "kysely";

// Backs the new staff-only verification review dashboard — the first real
// authorization concept anywhere in this app (confirmed via a full-codebase
// grep before writing this: no admin/staff/role field existed). Plain text,
// not a DB enum, matching this table's own existing looseness elsewhere
// (`gender`) and this codebase's general convention of enforcing
// literal-union values in application code, not the database. Kept as a
// plain string (not yet a finer-grained permission set) deliberately — see
// `requireStaffSession` in src/server/admin-auth.ts for the extension point
// if a narrower `verification_reviewer`-style permission is ever needed
// instead of the broad `staff` role.
//
// There is deliberately no self-service way to become staff. This
// migration seeds exactly one real staff account — the site owner — so the
// dashboard has someone who can use it the moment this ships. Deliberately
// done as a migration (not a separate seed script): every DB change in this
// project's actual deploy pipeline (`docker compose run --rm migrate`, see
// AI_HANDOFF.md) already goes through migrations, and nothing else runs
// automatically on deploy — a separate seed step would just be one more
// manual thing to remember to run against production and would likely be
// forgotten. The `UPDATE` itself is naturally idempotent (safe to run
// again, matches-or-no-ops either way) and case-insensitive, and logs a
// clear warning (not a hard failure — a missing founder account shouldn't
// block the rest of this migration, or every other migration behind it in
// the same deploy) if no account matched, which is the expected, harmless
// case on a brand-new empty database. The literal email below must stay in
// sync with `FOUNDER_EMAIL` in src/server/profile-code.ts; it's duplicated
// here rather than imported because migration files only import from
// `kysely` in this codebase (the migration runner's module resolution for
// `@/`-aliased app code is untested and not worth risking on a one-time
// data seed).
const FOUNDER_EMAIL = "ariyanfiles@gmail.com";

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("user")
    .addColumn("role", "text", (col) => col.notNull().defaultTo("user"))
    .execute();

  // Raw `sql` rather than the query builder — `Kysely<unknown>`'s migration-
  // time schema (no real table/column types available) doesn't resolve a
  // typed `.where()` on an `updateTable()` cleanly; `ilike` (no wildcards)
  // gives a plain case-insensitive equality check without needing
  // `lower(...)` on both sides.
  const result = await sql<{ id: string }>`
    update "user" set "role" = 'staff' where "email" ilike ${FOUNDER_EMAIL} returning "id"
  `.execute(db);

  if (result.rows.length === 0) {
    console.warn(
      `[0026_user_role] No account found for ${FOUNDER_EMAIL} — no staff account seeded. ` +
        `Run: UPDATE "user" SET role = 'staff' WHERE email ILIKE '${FOUNDER_EMAIL}'; once that account exists.`,
    );
  }
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable("user").dropColumn("role").execute();
}
