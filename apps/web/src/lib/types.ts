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
  // Overrides the default `/@${username}` profile link. Omit to keep the
  // default; pass `null` when there's no profile page to link to yet (real
  // signed-up authors have no public handle system — see AI_HANDOFF.md).
  profileHref?: string | null;
};

export type PostPreview = {
  id: string;
  thumbnailUrl?: string | null;
  thumbnailTone?: string;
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
  bio: string;
  stats: WriterStat[];
};
