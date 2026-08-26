import { describe, expect, it } from "vitest";
import {
  articleCoverAlt,
  shortMediaSuffix,
  mediaDateStamp,
  mediaNamePart,
  mediaStorageKey,
  profileImageAlt,
  serviceImageAlt,
  keyForPublicUrl,
  publicUrlForKey,
} from "@/lib/media-keys";

describe("mediaStorageKey", () => {
  const now = new Date(Date.UTC(2026, 7, 27));

  it("builds the documented shape for each kind of upload", () => {
    expect(
      mediaStorageKey({ folder: "profiles", entityId: "u1", title: "Ariyan Khan", role: "profile", suffix: "a83f", now }),
    ).toBe("profiles/u1/ariyan-khan-profile-2026-08-27-a83f.webp");

    expect(
      mediaStorageKey({ folder: "articles", entityId: "a1", title: "Why continents have their names", role: "cover", suffix: "b71c", now }),
    ).toBe("articles/a1/why-continents-have-their-names-cover-2026-08-27-b71c.webp");

    expect(
      mediaStorageKey({ folder: "services", entityId: "s1", title: "Video Editing", role: "service", suffix: "c29d", now }),
    ).toBe("services/s1/video-editing-service-2026-08-27-c29d.webp");
  });

  it("keeps every file for one entity under that entity's own folder", () => {
    // This is what makes a collision between two articles impossible, and
    // what lets an article's media be found or removed as a unit.
    const a = mediaStorageKey({ folder: "articles", entityId: "a1", title: "Same title", role: "cover", suffix: "1111", now });
    const b = mediaStorageKey({ folder: "articles", entityId: "a2", title: "Same title", role: "cover", suffix: "1111", now });
    expect(a).not.toBe(b);
    expect(a.startsWith("articles/a1/")).toBe(true);
    expect(b.startsWith("articles/a2/")).toBe(true);
  });

  it("does not collide for two uploads to the same entity on the same day", () => {
    const a = mediaStorageKey({ folder: "articles", entityId: "a1", title: "T", role: "cover", suffix: "aaaa", now });
    const b = mediaStorageKey({ folder: "articles", entityId: "a1", title: "T", role: "cover", suffix: "bbbb", now });
    expect(a).not.toBe(b);
  });

  it("dates in UTC, so the stamp does not depend on who uploaded from where", () => {
    expect(mediaDateStamp(new Date("2026-08-27T23:30:00Z"))).toBe("2026-08-27");
    expect(mediaDateStamp(new Date("2026-08-27T00:30:00Z"))).toBe("2026-08-27");
  });
});

describe("mediaNamePart", () => {
  it("keeps a Bengali title readable instead of dropping it", () => {
    // The site already publishes Bengali slugs in article URLs; a media key
    // that silently became "cover" for every Bengali article would be a
    // step backwards from that.
    expect(mediaNamePart("নদীর ধারে", "cover")).toBe("নদীর-ধারে-cover");
  });

  it("falls back to the role alone when there is nothing sluggable", () => {
    // An untitled draft, or a title written entirely in emoji — the result
    // must not start with a stray hyphen.
    expect(mediaNamePart("", "cover")).toBe("cover");
    expect(mediaNamePart(null, "profile")).toBe("profile");
    expect(mediaNamePart("🙂🙂", "service")).toBe("service");
  });

  it("trims a long title at a word boundary", () => {
    const part = mediaNamePart(Array.from({ length: 40 }, () => "word").join(" "), "cover");
    expect(part.endsWith("-cover")).toBe(true);
    expect(part.length).toBeLessThanOrEqual(60 + "-cover".length);
    expect(part).not.toContain("--");
  });
});

describe("alt text", () => {
  it("names the person or the article, since that is what makes it useful", () => {
    expect(profileImageAlt("Ariyan Khan")).toBe("Profile photo of Ariyan Khan");
    expect(articleCoverAlt("Why continents have their names")).toBe(
      "Cover image for Why continents have their names",
    );
    expect(serviceImageAlt("Video Editing")).toBe("Cover image for Video Editing");
  });

  it("stays meaningful rather than empty when there is no name to use", () => {
    expect(profileImageAlt(null)).toBe("Profile photo");
    expect(articleCoverAlt("   ")).toBe("Article cover image");
    expect(serviceImageAlt(undefined)).toBe("Item cover image");
  });
});

describe("shortMediaSuffix", () => {
  it("is four hex characters", () => {
    for (let i = 0; i < 50; i++) expect(shortMediaSuffix()).toMatch(/^[0-9a-f]{4}$/);
  });

  it("varies, which is the entire reason it exists", () => {
    const seen = new Set(Array.from({ length: 200 }, () => shortMediaSuffix()));
    expect(seen.size).toBeGreaterThan(50);
  });
});

describe("public URL and key round trip", () => {
  const base = "https://media.bookween.com";

  it("returns the exact key it was given, for every script a title can use", () => {
    // The delete path recovers a key from a stored URL. If these two ever
    // disagree, nothing fails loudly — objects are simply left behind
    // forever, which is the kind of bug you find on a storage bill.
    for (const key of [
      "profiles/u1/ariyan-khan-profile-2026-08-27-a83f.webp",
      "articles/a1/নদীর-ধারে-cover-2026-08-27-b71c.webp",
      "services/s1/video-editing-service-2026-08-27-c29d.webp",
    ]) {
      expect(keyForPublicUrl(base, publicUrlForKey(base, key))).toBe(key);
    }
  });

  it("keeps the slashes that make a key a path", () => {
    const url = publicUrlForKey(base, "articles/a1/নদীর-cover-2026-08-27-b71c.webp");
    expect(url.startsWith("https://media.bookween.com/articles/a1/")).toBe(true);
    expect(url).not.toContain("%2F");
  });

  it("tolerates a trailing slash on the configured base", () => {
    expect(publicUrlForKey("https://media.bookween.com/", "a/b.webp")).toBe(
      "https://media.bookween.com/a/b.webp",
    );
  });

  it("refuses a URL that does not belong to this bucket", () => {
    // Otherwise a delete could be aimed at something we never wrote.
    expect(keyForPublicUrl(base, "https://example.com/articles/a1/x.webp")).toBeNull();
  });

  it("returns older plain-ASCII keys unchanged", () => {
    // Everything uploaded before this existed was never encoded.
    expect(keyForPublicUrl(base, `${base}/articles/a1/0198-uuid-style.webp`)).toBe(
      "articles/a1/0198-uuid-style.webp",
    );
  });
});
