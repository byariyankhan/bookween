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
