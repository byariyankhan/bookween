import { sql, type Kysely } from "kysely";

// Duplicated from src/server/profile-code.ts on purpose — migrations run
// standalone via tsx (see src/server/db/migrate.ts), and no other migration
// imports app code through the "@/" alias, so this stays self-contained
// rather than being the first to rely on that resolving correctly here.
function baseHandleFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const slug = (s: string) =>
    s
      .normalize("NFC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}]+/gu, "");
  const first = parts[0] ? slug(parts[0]) : "";
  const last = parts.length > 1 ? slug(parts[parts.length - 1]) : "";
  return `${first}${last}` || "user";
}

// User's own correction to the previous two profile-id attempts: the site
// owner's account gets a bare code with no digit at all ("special"), and
// every other real user gets a small, sequential registration number
// starting at 01 — not the global-signup-count-starting-at-100000 scheme
// the previous migrations (0005 and its later backfills) used. The owner's
// row never consumes a slot in this new numbering, so the very next real
// signup after them is "01", not "02".
const FOUNDER_EMAIL = "ariyanfiles@gmail.com";

// `Kysely<unknown>` (what every migration gets — see migrate.ts) has no
// typed tables, so the query-builder API isn't usable here; every other
// migration in this project uses raw `sql` for the same reason.
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`create sequence if not exists profile_number_seq start 1`.execute(db);

  const { rows } = await sql<{
    userId: string;
    name: string;
    email: string;
  }>`
    select profile."userId" as "userId", "user".name as name, "user".email as email
    from profile
    inner join "user" on "user".id = profile."userId"
    order by "user"."createdAt" asc
  `.execute(db);

  let nextNumber = 1;
  for (const row of rows) {
    const base = baseHandleFromName(row.name);
    const isFounder = row.email.trim().toLowerCase() === FOUNDER_EMAIL;
    const code = isFounder ? base : `${base}${String(nextNumber).padStart(2, "0")}`;
    if (!isFounder) nextNumber += 1;

    await sql`update profile set code = ${code} where "userId" = ${row.userId}`.execute(db);
  }

  // Only advance the sequence if a real backfilled number actually used
  // it — `setval` with 0 would violate a fresh sequence's MINVALUE 1, and a
  // freshly created sequence's own first `nextval()` already correctly
  // returns 1 with no `setval` call needed.
  if (nextNumber > 1) {
    await sql`select setval('profile_number_seq', ${nextNumber - 1}, true)`.execute(db);
  }
}

export async function down(): Promise<void> {
  // Data-only migration (renumbers existing codes) — no schema to revert,
  // and the previous codes aren't recoverable once overwritten. Left as a
  // no-op like other data-backfill migrations in this project.
}
