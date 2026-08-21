import { slugify } from "@/lib/slugify";
import { db } from "@/server/db/client";

const MIN_SUFFIX_DIGITS = 2;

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

// One more account with the same first+last name gets the next number in
// its own per-name sequence — not a global signup count — e.g. the first
// two "Ariyan Khan"s become ariyankhan01, ariyankhan02. Retries on a real
// unique-constraint violation (profile.code is `unique`) rather than
// checking-then-inserting, since two same-named signups landing at the same
// moment is a real race otherwise — same reasoning as the draft-autosave
// and postView races elsewhere in this project.
export async function createProfileForUser(userId: string, name: string): Promise<string> {
  const base = baseHandleFromName(name);
  let suffix = 1;

  while (true) {
    const code = `${base}${String(suffix).padStart(MIN_SUFFIX_DIGITS, "0")}`;
    try {
      await db.insertInto("profile").values({ userId, code }).execute();
      return code;
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        suffix += 1;
        continue;
      }
      throw error;
    }
  }
}
