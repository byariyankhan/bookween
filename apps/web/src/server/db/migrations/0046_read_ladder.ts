import { sql, type Kysely } from "kysely";

// The read ladder (Reach Engine §03): open → qualified_view (the existing
// postRead row) → meaningful_read (≥30s active dwell + ≥40% scroll) →
// completed_read (reached the end of the article body). Stored as
// timestamps on the existing one-row-per-(post,reader) postRead table —
// each rung can only ever be reached once per reader per post, and the
// row's own createdAt (first open) is what the server validates elapsed
// time against.
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`alter table "postRead" add column "meaningfulAt" timestamptz`.execute(db);
  await sql`alter table "postRead" add column "completedAt" timestamptz`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`alter table "postRead" drop column "meaningfulAt"`.execute(db);
  await sql`alter table "postRead" drop column "completedAt"`.execute(db);
}
