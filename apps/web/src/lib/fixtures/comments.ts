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

const users = {
  rahat: {
    id: "rahat-hossain",
    name: "Rahat Hossain",
    initials: "RH",
    color: 1,
  },
  nusrat: {
    id: "nusrat-jahan",
    name: "Nusrat Jahan",
    initials: "NJ",
    color: 11,
  },
  karim: {
    id: "karim-ahmed",
    name: "Karim Ahmed",
    initials: "KA",
    color: 6,
  },
  siam: {
    id: "siam-rahman",
    name: "Siam Rahman",
    initials: "SR",
    color: 10,
  },
  fatema: {
    id: "fatema-akter",
    name: "Fatema Akter",
    initials: "FA",
    color: 1,
  },
  sarah: {
    id: "sarah-ahmed",
    name: "Sarah Ahmed",
    initials: "SA",
    color: 2,
  },
} satisfies Record<string, CommentUser>;

export const commentTotalCount = 47;

export const articleComments: CommentItem[] = [
  {
    id: "comment-nusrat-letters",
    articleId: "on-slow-reading",
    parentId: null,
    body:
      "This is such a beautifully written piece. The way you described the feeling of receiving a handwritten letter really resonated with me. I still keep all the letters my grandmother wrote to me.",
    likeCount: 24,
    isLiked: false,
    createdAt: "2026-08-20T22:00:00.000Z",
    timestamp: "2 hours ago",
    user: users.nusrat,
    replies: [
      {
        id: "reply-rahat-treasure",
        articleId: "on-slow-reading",
        parentId: "comment-nusrat-letters",
        body:
          "Thank you so much, Nusrat! Your grandmother's letters sound like a real treasure. That's exactly what inspired me to write this.",
        likeCount: 8,
        isLiked: false,
        createdAt: "2026-08-20T23:00:00.000Z",
        timestamp: "1 hour ago",
        isOwn: true,
        user: users.rahat,
        replies: [],
      },
      {
        id: "reply-karim-writing-again",
        articleId: "on-slow-reading",
        parentId: "comment-nusrat-letters",
        body:
          "I agree with Nusrat. This article made me want to start writing letters again.",
        likeCount: 5,
        isLiked: false,
        createdAt: "2026-08-20T23:15:00.000Z",
        timestamp: "45 min ago",
        user: users.karim,
        replies: [],
      },
    ],
  },
  {
    id: "comment-siam-journaling",
    articleId: "on-slow-reading",
    parentId: null,
    body:
      "Great article! I think in the age of instant messaging, we've lost the patience and thoughtfulness that letter writing demands. Would love to read a follow-up on how journaling compares.",
    likeCount: 18,
    isLiked: false,
    createdAt: "2026-08-20T19:00:00.000Z",
    timestamp: "5 hours ago",
    user: users.siam,
    replies: [
      {
        id: "reply-rahat-follow-up",
        articleId: "on-slow-reading",
        parentId: "comment-siam-journaling",
        body:
          "That's a great idea for a follow-up piece! Journaling vs letter writing - both are intimate forms of expression but serve very different purposes.",
        likeCount: 12,
        isLiked: false,
        createdAt: "2026-08-20T20:00:00.000Z",
        timestamp: "4 hours ago",
        isOwn: true,
        user: users.rahat,
        replies: [],
      },
    ],
  },
  {
    id: "comment-fatema-students",
    articleId: "on-slow-reading",
    parentId: null,
    body:
      "I shared this with my students. We're going to do a letter-writing exercise in class next week. Thank you for the inspiration!",
    likeCount: 31,
    isLiked: false,
    createdAt: "2026-08-20T16:00:00.000Z",
    timestamp: "8 hours ago",
    user: users.fatema,
    replies: [],
  },
  {
    id: "comment-sarah-attention",
    articleId: "on-slow-reading",
    parentId: null,
    body:
      "The part about attention as a practiced skill felt especially true. Slow reading almost feels like a small rebellion now.",
    likeCount: 14,
    isLiked: false,
    createdAt: "2026-08-20T13:00:00.000Z",
    timestamp: "11 hours ago",
    user: users.sarah,
    replies: [],
  },
  {
    id: "comment-karim-classroom",
    articleId: "on-slow-reading",
    parentId: null,
    body:
      "This would make a wonderful discussion prompt for a writing workshop.",
    likeCount: 9,
    isLiked: false,
    createdAt: "2026-08-19T18:00:00.000Z",
    timestamp: "1 day ago",
    user: users.karim,
    replies: [],
  },
];

export const currentCommentUser: CommentUser = users.rahat;
