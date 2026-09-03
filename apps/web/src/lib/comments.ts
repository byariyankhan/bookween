// Client-safe types only. This used to be lib/fixtures/comments.ts and also
// carried a hand-written sample dataset; the real screens have rendered
// real rows for weeks, so the sample is gone and only the shape remains.

import type { AvatarColor } from "@/lib/types";

export type CommentUser = {
  id: string;
  name: string;
  initials: string;
  color: AvatarColor;
  // Real uploaded profile photo — undefined/null falls back to initials+color.
  image?: string | null;
  // `/id/{code}` profile link — undefined/null (fixture commenters, or a real
  // commenter somehow missing a profile row) renders the name/avatar as
  // plain, non-clickable text instead.
  profileHref?: string | null;
  // Writer verification-category slug for the inline WriterBadge; absent
  // for readers and fixture data.
  badgeSlug?: string | null;
};

export type CommentItem = {
  id: string;
  articleId: string;
  parentId: string | null;
  body: string;
  likeCount: number;
  isLiked: boolean;
  createdAt: string;
  timestamp: string;
  isOwn?: boolean;
  user: CommentUser;
  replies: CommentItem[];
};

// Paging (see server/comments.ts getCommentsForPost): the article page
// renders COMMENTS_FIRST_PAGE threads, and each "Load more" asks for
// COMMENTS_PAGE_SIZE more. Here rather than in server/ because the
// client sends the page size in the request.
export const COMMENTS_FIRST_PAGE = 3;
export const COMMENTS_PAGE_SIZE = 10;
