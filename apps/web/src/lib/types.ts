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
  thumbnailUrl?: string | null;
  thumbnailTone?: string;
  // Members-only posts carry the Members Only tag on every thumbnail
  // (bottom-right) — optional so fixture data is untouched.
  visibility?: "public" | "members";
  topic: string;
  title: string;
  excerpt: string;
  author: WriterPreview;
  readMinutes: number;
  publishedAt: string;
  stats: {
    views: number;
    likes: number;
    comments: number;
  };
};

export type WriterStat = {
  label: string;
  value: string;
};

export type WriterProfile = {
  id: string;
  username: string;
  name: string;
  initials: string;
  color: AvatarColor;
  location: string;
  isOnline: boolean;
  bio: string;
  stats: WriterStat[];
};
