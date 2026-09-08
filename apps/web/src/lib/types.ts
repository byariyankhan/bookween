export type AvatarColor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type WriterPreview = {
  id: string;
  username: string;
  name: string;
  initials: string;
  color: AvatarColor;
  // Real uploaded profile photo — undefined/null falls back to the
  // initials+color avatar (fixture writers never set this).
  image?: string | null;
  hasNew: boolean;
  // The writer's verification-category slug — keys the WriterBadge icon
  // shown beside their name on every surface. null/absent = reader.
  badgeSlug?: string | null;
  // Public profile URL when the author has a real internal profile code.
  // Pass null when no public profile route is available yet.
  profileHref?: string | null;
};

export type PostPreview = {
  id: string;
  // The article's real URL segment. Cards link through /p/{id}, which
  // resolves either form — but a canonical link (a hub page's ItemList,
  // anything a crawler follows) has to be /article/{slug} rather than a
  // redirect. Optional because fixture data has no slug.
  slug?: string | null;
  thumbnailUrl?: string | null;
  thumbnailTone?: string;
  visibility?: "public" | "members";
  // Whether THIS viewer is shown the member-only chip on the thumbnail.
  //
  // Not the same as `visibility === "members"`, deliberately: the Figma feed
  // frames are named "hidden in feed for non-member" and "member-visible
  // label", so the chip marks which articles a reader's membership already
  // covers rather than advertising a lock to someone who cannot open it.
  // The server decides it per viewer (see memberOfWriterIds); anything that
  // does not set it — fixtures, a logged-out feed — correctly shows nothing.
  showMemberLabel?: boolean;
  topic: string;
  title: string;
  excerpt: string;
  author: WriterPreview;
  readMinutes: number;
  /**
   * ISO 8601 instant the article was published.
   *
   * This field used to hold the en-GB short string ("8 Sep 2026"), which made
   * `publishedAt` mean one thing on a card and another on
   * `GET /api/v1/articles/[slugOrId]`, where it has always been the ISO
   * instant. One name, two formats, and a native client cannot tell which it
   * has. The formatted string moved to `publishedShort`.
   */
  publishedAt: string;
  /** The en-GB short label the card shows ("8 Sep 2026"). Derived from `publishedAt`. */
  publishedShort: string;
  stats: {
    views: number;
    likes: number;
    comments: number;
  };
};


