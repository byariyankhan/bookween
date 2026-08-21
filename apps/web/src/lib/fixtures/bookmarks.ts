import type { PostPreview, WriterPreview } from "@/lib/types";

export type BookmarkFolder = {
  id: string;
  name: string;
  isSystem: boolean;
};

export type BookmarkedPost = PostPreview & {
  folderIds: string[];
  bookmarkedAt: string;
};

export const bookmarkFolders: BookmarkFolder[] = [
  { id: "all", name: "All", isSystem: true },
  { id: "reading-list", name: "Reading List", isSystem: true },
  { id: "favorites", name: "Favorites", isSystem: true },
  { id: "fiction", name: "Fiction", isSystem: false },
  { id: "non-fiction", name: "Non-Fiction", isSystem: false },
  { id: "technology", name: "Technology", isSystem: false },
];

const authors = {
  rahat: {
    id: "rahat-hossain",
    username: "rahathossain",
    name: "Rahat Hossain",
    initials: "RH",
    color: 1,
    hasNew: true,
  },
  nusrat: {
    id: "nusrat-jahan",
    username: "nusratnotes",
    name: "Nusrat Jahan",
    initials: "NJ",
    color: 4,
    hasNew: true,
  },
  karim: {
    id: "karim-ahmed",
    username: "karimahmed",
    name: "Karim Ahmed",
    initials: "KA",
    color: 5,
    hasNew: false,
  },
  fatema: {
    id: "fatema-akter",
    username: "fatemaakter",
    name: "Fatema Akter",
    initials: "FA",
    color: 10,
    hasNew: false,
  },
  siam: {
    id: "siam-rahman",
    username: "siamrahman",
    name: "Siam Rahman",
    initials: "SR",
    color: 8,
    hasNew: false,
  },
  mithila: {
    id: "mithila-das",
    username: "mithiladas",
    name: "Mithila Das",
    initials: "MD",
    color: 3,
    hasNew: false,
  },
  sarah: {
    id: "sarah-ahmed",
    username: "sarahwrites",
    name: "Sarah Ahmed",
    initials: "SA",
    color: 2,
    hasNew: false,
  },
  tanvir: {
    id: "tanvir-rahman",
    username: "tanvirrahman",
    name: "Tanvir Rahman",
    initials: "TR",
    color: 8,
    hasNew: true,
  },
} satisfies Record<string, WriterPreview>;

const tones = [
  "#3A242B",
  "#1D333D",
  "#302039",
  "#203729",
  "#3A281F",
  "#172E38",
  "#2D263A",
  "#253A31",
] as const;

const bookmarkSeeds: Array<{
  id: string;
  title: string;
  author: WriterPreview;
  readMinutes: number;
  publishedAt: string;
  stats: PostPreview["stats"];
  topic: string;
  folderIds: string[];
}> = [
  {
    id: "lost-art-letter-writing",
    title: "The Lost Art of Letter Writing",
    author: authors.rahat,
    readMinutes: 5,
    publishedAt: "Aug 15",
    stats: { views: 2400, likes: 128, comments: 32 },
    topic: "Non-Fiction",
    folderIds: ["reading-list", "favorites", "non-fiction"],
  },
  {
    id: "solitude-fuels-creativity",
    title: "Why Solitude Fuels Creativity",
    author: authors.nusrat,
    readMinutes: 7,
    publishedAt: "Aug 12",
    stats: { views: 1800, likes: 96, comments: 18 },
    topic: "Fiction",
    folderIds: ["reading-list", "fiction"],
  },
  {
    id: "mastering-storytelling",
    title: "Mastering the Art of Storytelling",
    author: authors.karim,
    readMinutes: 8,
    publishedAt: "Aug 10",
    stats: { views: 3100, likes: 245, comments: 56 },
    topic: "Fiction",
    folderIds: ["favorites", "fiction"],
  },
  {
    id: "digital-minimalism-2025",
    title: "Digital Minimalism in 2025",
    author: authors.fatema,
    readMinutes: 4,
    publishedAt: "Aug 8",
    stats: { views: 956, likes: 72, comments: 14 },
    topic: "Technology",
    folderIds: ["reading-list", "technology"],
  },
  {
    id: "vulnerability-non-fiction",
    title: "On Vulnerability in Non-Fiction",
    author: authors.siam,
    readMinutes: 6,
    publishedAt: "Aug 5",
    stats: { views: 1200, likes: 88, comments: 22 },
    topic: "Non-Fiction",
    folderIds: ["favorites", "non-fiction"],
  },
  {
    id: "future-bengali-literature",
    title: "The Future of Bengali Literature",
    author: authors.mithila,
    readMinutes: 10,
    publishedAt: "Jul 28",
    stats: { views: 4200, likes: 310, comments: 78 },
    topic: "Fiction",
    folderIds: ["reading-list", "fiction"],
  },
  {
    id: "reading-between-lines",
    title: "Reading Between the Lines",
    author: authors.sarah,
    readMinutes: 8,
    publishedAt: "Jul 25",
    stats: { views: 1900, likes: 118, comments: 25 },
    topic: "Non-Fiction",
    folderIds: ["non-fiction"],
  },
  {
    id: "courage-to-write-slowly",
    title: "The Courage to Write Slowly",
    author: authors.tanvir,
    readMinutes: 9,
    publishedAt: "Jul 22",
    stats: { views: 1500, likes: 102, comments: 19 },
    topic: "Non-Fiction",
    folderIds: ["reading-list", "non-fiction"],
  },
];

const extraTitles = [
  "Cities Made of Footnotes",
  "A Quiet History of Margins",
  "Notes on Creative Discipline",
  "What Libraries Remember",
  "The Small Rituals of Readers",
  "Essays After Midnight",
  "The Grammar of Belonging",
  "How Attention Becomes Art",
  "A Reader's Guide to Silence",
  "Letters from a Rainy Bookshop",
  "The Personal Essay's Return",
  "Why We Keep Commonplace Books",
  "Memory, Paper, and Time",
  "The Social Life of Stories",
  "Finding Voice in Revision",
  "The Long Patience of Books",
];

const extraAuthors = [
  authors.rahat,
  authors.nusrat,
  authors.karim,
  authors.fatema,
  authors.siam,
  authors.mithila,
  authors.sarah,
  authors.tanvir,
] as const;

const extraFolders = [
  ["reading-list", "non-fiction"],
  ["favorites", "fiction"],
  ["reading-list", "technology"],
  ["non-fiction"],
] as const;

const seedPosts: BookmarkedPost[] = bookmarkSeeds.map((post, index) => ({
  ...post,
  excerpt: "A saved article from your reading collection.",
  thumbnailTone: tones[index % tones.length],
  bookmarkedAt: `2026-08-${String(15 - index).padStart(2, "0")}`,
}));

const generatedPosts: BookmarkedPost[] = extraTitles.map((title, index) => ({
  id: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
  title,
  topic: index % 3 === 1 ? "Fiction" : index % 3 === 2 ? "Technology" : "Non-Fiction",
  excerpt: "A saved article from your reading collection.",
  author: extraAuthors[index % extraAuthors.length],
  readMinutes: 4 + (index % 7),
  publishedAt: index < 8 ? `Jul ${20 - index}` : `Jun ${28 - index}`,
  stats: {
    views: 780 + index * 210,
    likes: 54 + index * 13,
    comments: 8 + index * 4,
  },
  folderIds: [...extraFolders[index % extraFolders.length]],
  thumbnailTone: tones[(index + 3) % tones.length],
  bookmarkedAt: `2026-07-${String(24 - index).padStart(2, "0")}`,
}));

export const bookmarkedPosts: BookmarkedPost[] = [
  ...seedPosts,
  ...generatedPosts,
];
