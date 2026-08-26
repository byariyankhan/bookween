import { canonicalizeEmail } from "@/lib/email";
import { db } from "@/server/db/client";

/**
 * The account (if any) whose email reaches the same real inbox as `email`.
 *
 * One real inbox, one account. Better-Auth's own unique-email check catches
 * an exact case-insensitive repeat; this catches the cheap variants that
 * still land in the same mailbox — Gmail's ignored dots, and the "+suffix"
 * sub-addressing nearly every provider supports.
 *
 * Signup was guarded from the start. The email-CHANGE flow was not, and
 * could not be by the same seam: Better-Auth's validateUserInfo only runs
 * for create-user / link-account / sign-in, never for an update, and the
 * change-email route's own duplicate check is an exact `findUserByEmail`.
 * So without this, an account could be moved onto a canonical duplicate of
 * someone else's address — the exact rule signup enforces, bypassed by
 * editing a field afterwards.
 *
 * Deliberately takes no "exclude this user" argument. The seam that has to
 * enforce this on an update is a database hook that is handed a partial row
 * and no reliable session — asking it for the current user id produced
 * `undefined` in practice, and the account's own row then looked like a
 * collision with itself. Callers compare the returned address instead: a row
 * whose email IS the address being set is that same account, and only a row
 * with a DIFFERENT address is a real second account on one inbox.
 *
 * Scans every user row, as the signup check always has. Fine at this size
 * and honest about it; the fix when it stops being fine is a stored
 * canonical column with a unique index, not a cleverer query here.
 */
export async function findCanonicalEmailCollision(
  email: string,
): Promise<{ id: string; email: string; emailVerified: boolean } | null> {
  const canonical = canonicalizeEmail(email);
  const rows = await db.selectFrom("user").select(["id", "email", "emailVerified"]).execute();

  return rows.find((row) => canonicalizeEmail(row.email) === canonical) ?? null;
}

/**
 * Would setting an account's address to `email` put two accounts on one real
 * inbox? True only when some OTHER address already reaches it — an existing
 * row holding this exact address is either the same account writing its own
 * email back (which every verification does) or an exact duplicate, which
 * Better-Auth refuses on its own.
 *
 * Changing between two spellings of your own address counts as a collision
 * and is refused. It is the same inbox, so there is nothing to gain, and
 * refusing keeps this rule to one sentence instead of a special case.
 */
export async function wouldShareAnInbox(email: string): Promise<boolean> {
  const collision = await findCanonicalEmailCollision(email);
  return collision !== null && collision.email.toLowerCase() !== email.trim().toLowerCase();
}
