import { sql, type Kysely } from "kysely";

// The strict role rule (founder, 2026-08-25, refined same day): Follow
// targets writers only — a Reader can never be followed. (Friendship:
// nobody can SEND a request TO a writer, but existing friendships
// involving writers survive, so friendRequest rows are deliberately NOT
// touched here.) The API routes enforce the rule for every new
// relationship; this migration removes only the follows that predate it.
// Irreversible by design — `down` can't resurrect deleted rows. Note:
// the dev database ran an earlier draft of this migration that also
// removed writer-involving friendRequest rows (dev test data only);
// production runs this final version.
export async function up(db: Kysely<unknown>): Promise<void> {
  // Follows whose target is not a verified writer.
  await sql`
    delete from follow
    where "followingId" not in (
      select "userId" from profile where "verifiedCategory" is not null
    )
  `.execute(db);
}

export async function down(): Promise<void> {
  // Deleted relationship rows can't be restored; nothing to undo.
}
