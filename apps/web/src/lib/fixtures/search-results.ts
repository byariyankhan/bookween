import type { AvatarColor } from "@/lib/types";

export type SearchTab = "articles" | "writers" | "tags";

export type SearchArticleResult = {
  id: string;
  title: string;
  description: string;
  readMinutes: number;
  publishedAt: string;
  thumbnailTone: string;
  author: {
    id: string;
    username: string;
    name: string;
    initials: string;
    color: AvatarColor;
    image?: string | null;
    badgeSlug?: string | null;
  };
  stats: {
    views: number;
    likes: number;
    comments: number;
  };
};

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

export const searchTotals: Record<SearchTab, number> = {
  articles: 142,
  writers: 18,
  tags: 9,
};

export const searchArticleResults: SearchArticleResult[] = [
  {
    id: "on-slow-reading",
    title: "The Lost Art of Letter Writing",
    description:
      "Exploring the beauty and intimacy of handwritten correspondence in a digital age. How putting pen to paper connects us in ways that digital communication cannot...",
    readMinutes: 5,
    publishedAt: "Aug 15",
    thumbnailTone: "#202530",
    author: {
      id: "rahat-hossain",
      username: "rahathossain",
      name: "Rahat Hossain",
      initials: "RH",
      color: 1,
    },
    stats: { views: 2400, likes: 128, comments: 32 },
  },
  {
    id: "letters-that-changed-history",
    title: "Letters That Changed History",
    description:
      "From Einstein's love letters to Martin Luther King's Birmingham jail letter - examining how the written word shaped world events and moved generations...",
    readMinutes: 8,
    publishedAt: "Aug 12",
    thumbnailTone: "#2B2C37",
    author: {
      id: "nusrat-jahan",
      username: "nusratnotes",
      name: "Nusrat Jahan",
      initials: "NJ",
      color: 11,
    },
    stats: { views: 3800, likes: 245, comments: 56 },
  },
  {
    id: "future-self-letter-writing",
    title: "Why I Started Writing Letters to My Future Self",
    description:
      "A personal journey into self-reflection through letter writing. How this simple practice became my most powerful tool for growth and accountability...",
    readMinutes: 6,
    publishedAt: "Aug 10",
    thumbnailTone: "#322E3E",
    author: {
      id: "siam-rahman",
      username: "siamrahman",
      name: "Siam Rahman",
      initials: "SR",
      color: 6,
    },
    stats: { views: 1600, likes: 92, comments: 22 },
  },
  {
    id: "calligraphy-renaissance",
    title: "The Calligraphy Renaissance: When Writing Becomes Art",
    description:
      "How the ancient art of beautiful writing is finding new life in the digital age. From Instagram calligraphers to wedding invitations...",
    readMinutes: 7,
    publishedAt: "Aug 5",
    thumbnailTone: "#40384A",
    author: {
      id: "mithila-das",
      username: "mithiladas",
      name: "Mithila Das",
      initials: "MD",
      color: 10,
    },
    stats: { views: 2100, likes: 156, comments: 18 },
  },
  {
    id: "epistolary-fiction",
    title: "Dear Reader: The Power of Epistolary Fiction",
    description:
      "An exploration of novels written entirely in letters - from Les Liaisons Dangereuses to modern email-format stories. Why this format still captivates...",
    readMinutes: 9,
    publishedAt: "Jul 28",
    thumbnailTone: "#43394B",
    author: {
      id: "karim-ahmed",
      username: "karimahmed",
      name: "Karim Ahmed",
      initials: "KA",
      color: 9,
    },
    stats: { views: 1900, likes: 134, comments: 45 },
  },
];

export const searchWriterResults: SearchWriterResult[] = [
  {
    id: "rahat-hossain",
    username: "rahathossain",
    name: "Rahat Hossain",
    bio: "Writer & Essayist",
    initials: "RH",
    color: 1,
    followers: 2300,
    articles: 47,
    isFollowing: false,
  },
  {
    id: "nusrat-jahan",
    username: "nusratnotes",
    name: "Nusrat Jahan",
    bio: "Literary Critic",
    initials: "NJ",
    color: 11,
    followers: 1800,
    articles: 29,
    isFollowing: false,
  },
  {
    id: "mithila-das",
    username: "mithiladas",
    name: "Mithila Das",
    bio: "Fiction Writer",
    initials: "MD",
    color: 6,
    followers: 1400,
    articles: 22,
    isFollowing: false,
  },
  {
    id: "siam-rahman",
    username: "siamrahman",
    name: "Siam Rahman",
    bio: "Memoir and craft essays",
    initials: "SR",
    color: 10,
    followers: 1100,
    articles: 18,
    isFollowing: true,
  },
];

export const searchTagResults: SearchTagResult[] = [
  { name: "letterwriting", displayName: "#letterwriting", articleCount: 142, followerCount: 8200 },
  { name: "nonfiction", displayName: "#nonfiction", articleCount: 388, followerCount: 12000 },
  { name: "writing", displayName: "#writing", articleCount: 620, followerCount: 18000 },
  { name: "creativity", displayName: "#creativity", articleCount: 244, followerCount: 9300 },
  { name: "literature", displayName: "#literature", articleCount: 510, followerCount: 15000 },
  { name: "journaling", displayName: "#journaling", articleCount: 86, followerCount: 4100 },
  { name: "calligraphy", displayName: "#calligraphy", articleCount: 52, followerCount: 2900 },
  { name: "fiction", displayName: "#fiction", articleCount: 430, followerCount: 13200 },
];

export const relatedSearchTags = [
  "letterwriting",
  "nonfiction",
  "writing",
  "creativity",
  "literature",
  "journaling",
  "calligraphy",
  "fiction",
];

export const suggestedSearchWriters = searchWriterResults.slice(0, 3);
