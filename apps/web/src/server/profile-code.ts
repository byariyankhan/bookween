import { sql } from "kysely";
import { slugify } from "@/lib/slugify";
import { db } from "@/server/db/client";

// First name + last name (first and last *words* of whatever they typed —
// middle names are dropped), lowercased/slugified, concatenated with no
// separator. A name with no letters/digits at all (e.g. only emoji) falls
// back to "user", matching slugify's own "untitled" fallback convention.
export function baseHandleFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ? slugify(parts[0]) : "";
  const last = parts.length > 1 ? slugify(parts[parts.length - 1]) : "";
  // slugify() can leave an internal hyphen for a name with its own
  // punctuation (e.g. "Jean-Paul") — stripped here since the id is meant to
  // read as one unbroken word, not a slug.
  const base = `${first}${last}`.replaceAll("-", "");
  return base || "user";
}

// Every signup gets {name}{number}, where the number is that account's own
// small, sequential registration rank starting at 01
// (0020_profile_number_scheme.ts).
//
// There used to be a FOUNDER_EMAIL special case here giving the owner's
// account a bare, digit-free code. It was removed on 2026-08-26: this
// function only ever runs at signup, the owner's account was created long
// ago, and its `ariyankhan` code is stored in the database — so the branch
// could never fire again and only kept a personal email hardcoded in the
// source. The owner's existing bare code is unaffected, and it stays the
// reason the first ordinary signup is "01" rather than "02" (that account
// never consumed a slot in profile_number_seq). Migrations 0020/0026 still
// carry their own frozen copies of the email; applied history is never
// edited. If a bare handle is ever wanted for some account again, that is
// a one-row database update, not a permanent rule in code.
export async function createProfileForUser(userId: string, name: string): Promise<string> {
  const base = baseHandleFromName(name);

  const { rows } = await sql<{ n: string }>`select nextval('profile_number_seq')::text as n`.execute(
    db,
  );
  const code = `${base}${rows[0].n.padStart(2, "0")}`;

  await db.insertInto("profile").values({ userId, code }).execute();
  return code;
}
