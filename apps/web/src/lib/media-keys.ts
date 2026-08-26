import { slugify } from "@/lib/slugify";

// Storage keys for uploaded media, built on the server from what the file
// IS rather than from what the uploader called it.
//
// Why not the original filename: it is attacker-controlled, frequently
// meaningless (IMG_4821.HEIC, screenshot.png), often carries someone's
// local folder habits, and can collide. Why not a bare uuid, which is what
// this replaced: it tells a search engine — and anyone reading a link —
// nothing at all.
//
// The shape is `{folder}/{entityId}/{name}-{role}-{date}-{suffix}.webp`:
//
//   profiles/{userId}/ariyan-khan-profile-2026-08-27-a83f.webp
//   articles/{articleId}/why-continents-have-their-names-cover-2026-08-27-b71c.webp
//   services/{serviceId}/video-editing-service-2026-08-27-c29d.webp
//
// The entity id keeps every file for one thing together and makes a
// collision between two entities impossible; the random suffix does the
// same within one entity. The name part is a SNAPSHOT of the title at
// upload time and is never rewritten afterwards — renaming stored objects
// because someone edited a title would break every URL already stored,
// indexed, or shared, for no reader-visible gain.

export type MediaRole = "profile" | "cover" | "service" | "image";

const MAX_NAME_LENGTH = 60;

/**
 * Four hex characters of randomness, enough to separate two uploads to the
 * same entity on the same day — the entity folder already rules out any
 * collision between different things.
 *
 * Web Crypto rather than node:crypto on purpose: this module is imported by
 * client components too (for alt text), and a node: import would break the
 * browser bundle.
 */
export function shortMediaSuffix(): string {
  const bytes = new Uint8Array(2);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** UTC, so the same upload is not dated differently depending on who ran it. */
export function mediaDateStamp(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * The readable part of the filename. Reuses the site's own slugify — the
 * one that already handles Bengali correctly — then trims to a whole word,
 * since a key is a filename and not a place for a 200-character title.
 *
 * Falls back to the role alone when a title has nothing sluggable in it (an
 * untitled draft, or a name written entirely in emoji), which yields
 * `cover-2026-08-27-b71c.webp` rather than a stray leading hyphen.
 */
export function mediaNamePart(title: string | null | undefined, role: MediaRole): string {
  const slug = slugify(title ?? "");
  if (!slug) return role;

  if (slug.length <= MAX_NAME_LENGTH) return `${slug}-${role}`;
  const cut = slug.slice(0, MAX_NAME_LENGTH);
  const lastHyphen = cut.lastIndexOf("-");
  const trimmed = (lastHyphen > 0 ? cut.slice(0, lastHyphen) : cut).replace(/-+$/, "");
  return `${trimmed || role}-${role}`;
}

export function mediaStorageKey(options: {
  folder: "profiles" | "articles" | "services";
  entityId: string;
  title: string | null | undefined;
  role: MediaRole;
  suffix: string;
  now?: Date;
}): string {
  const { folder, entityId, title, role, suffix, now } = options;
  return `${folder}/${entityId}/${mediaNamePart(title, role)}-${mediaDateStamp(now)}-${suffix}.webp`;
}

// Alt text is DERIVED at render time from the entity's current name or
// title, not stored beside the file. Stored alt text goes stale the moment
// someone edits a title — and unlike the storage key, which has to stay
// fixed because URLs are permanent, there is no cost to alt text being
// correct today.
export function profileImageAlt(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  return trimmed ? `Profile photo of ${trimmed}` : "Profile photo";
}

export function articleCoverAlt(title: string | null | undefined): string {
  const trimmed = (title ?? "").trim();
  return trimmed ? `Cover image for ${trimmed}` : "Article cover image";
}

export function serviceImageAlt(title: string | null | undefined): string {
  const trimmed = (title ?? "").trim();
  return trimmed ? `Cover image for ${trimmed}` : "Item cover image";
}

// A key can contain any script the title was written in — Bengali article
// titles are ordinary here — so each path segment is percent-encoded on the
// way into a public URL and decoded on the way back. Encoding the whole key
// at once would eat the slashes that make it a path.
//
// These two must stay exact inverses: the delete path recovers a key from a
// stored URL, and a mismatch there does not fail loudly, it just quietly
// leaves objects behind forever.
export function publicUrlForKey(baseUrl: string, key: string): string {
  const encoded = key.split("/").map(encodeURIComponent).join("/");
  return `${baseUrl.replace(/\/$/, "")}/${encoded}`;
}

export function keyForPublicUrl(baseUrl: string, url: string): string | null {
  const base = `${baseUrl.replace(/\/$/, "")}/`;
  if (!url.startsWith(base)) return null;
  const encoded = url.slice(base.length);
  try {
    return encoded.split("/").map(decodeURIComponent).join("/");
  } catch {
    // Not valid percent-encoding — treat it as already raw rather than
    // throwing, since keys written before this were plain ASCII.
    return encoded;
  }
}
