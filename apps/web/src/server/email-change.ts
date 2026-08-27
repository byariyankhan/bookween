import { createHash, timingSafeEqual } from "node:crypto";

// The emailed code is stored hashed. A pending email change is a takeover
// in one step for anyone who can read that table, and the row lives long
// enough (15 minutes) for that to matter.
//
// SHA-256 rather than a slow KDF, deliberately: this is a server-generated
// random code with a 15-minute life and three attempts, not a
// human-chosen password, so the reason to make verification slow does not
// apply.
export function hashEmailChangeCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

export function emailChangeCodeMatches(code: string, storedHash: string): boolean {
  const given = Buffer.from(hashEmailChangeCode(code), "hex");
  const stored = Buffer.from(storedHash, "hex");
  // Both are SHA-256 digests, so lengths only differ if the row is
  // corrupt — and timingSafeEqual throws on a length mismatch rather than
  // returning false.
  if (given.length !== stored.length) return false;
  return timingSafeEqual(given, stored);
}
