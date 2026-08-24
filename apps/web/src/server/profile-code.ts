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

// The site owner's own account gets a bare, digit-free code — a deliberate
// one-off special case, not a bug. Every other real signup gets
// {name}{number}, where the number is that account's own small, sequential
// registration rank starting at 01 (0020_profile_number_scheme.ts), NOT
// counting the owner's account at all — the owner's row never consumes a
// slot in `profile_number_seq`, so the very next real signup after them is
// "01", not "02".
export const FOUNDER_EMAIL = "ariyanfiles@gmail.com";

export async function createProfileForUser(
  userId: string,
  name: string,
  email: string,
): Promise<string> {
  const base = baseHandleFromName(name);

  if (email.trim().toLowerCase() === FOUNDER_EMAIL) {
    await db.insertInto("profile").values({ userId, code: base }).execute();
    return base;
  }

  const { rows } = await sql<{ n: string }>`select nextval('profile_number_seq')::text as n`.execute(
    db,
  );
  const code = `${base}${rows[0].n.padStart(2, "0")}`;

  await db.insertInto("profile").values({ userId, code }).execute();
  return code;
}
