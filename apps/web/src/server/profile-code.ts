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

// The number is the person's global registration number, not a per-name
// count — the 100,000th person to ever sign up (whatever their name) gets
// ...100000, so the id itself tells you which-numbered customer someone
// was at a glance. `profile_code_seq` (0005_profile_code.ts, starts at
// 100000) already existed for exactly this before names were added to the
// front of it — reused as-is, so numbering carries on rather than
// restarting. A Postgres sequence's `nextval()` is atomic on its own, so
// unlike the very first version of this function, there's no conflict to
// retry here.
export async function createProfileForUser(userId: string, name: string): Promise<string> {
  const base = baseHandleFromName(name);
  const { rows } = await sql<{ n: string }>`select nextval('profile_code_seq')::text as n`.execute(db);
  const code = `${base}${rows[0].n}`;

  await db.insertInto("profile").values({ userId, code }).execute();
  return code;
}
