// Client-safe types only. This used to be lib/fixtures/search-results.ts and also
// carried a hand-written sample dataset; the real screens have rendered
// real rows for weeks, so the sample is gone and only the shape remains.

import type { AvatarColor } from "@/lib/types";

// 03.03 (890:167) draws two filter pills. A legacy ?tab=tags URL is not
// an error — the /search route falls it through to articles.
export type SearchTab = "articles" | "writers";

export type SearchWriterResult = {
  id: string;
  username: string;
  name: string;
  bio: string;
  initials: string;
  color: AvatarColor;
  image?: string | null;
  badgeSlug?: string | null;
  followers: number;
  articles: number;
  isFollowing: boolean;
};

export type SearchTagResult = {
  name: string;
  displayName: string;
  articleCount: number;
  followerCount: number;
};
