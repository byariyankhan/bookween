import type { AvatarColor } from "@/lib/types";

export type FollowedWriter = {
  id: string;
  username: string;
  name: string;
  initials: string;
  avatarColor: AvatarColor;
  isOnline: boolean;
  unreadPosts: number;
};

export const followedSidebarWriters: FollowedWriter[] = [
  { id: "rahat-hossain", username: "rahathossain", name: "Rahat Hossain", initials: "RH", avatarColor: 1, isOnline: true, unreadPosts: 3 },
  { id: "sarah-ahmed", username: "sarahwrites", name: "Sarah Ahmed", initials: "SA", avatarColor: 2, isOnline: false, unreadPosts: 0 },
  { id: "the-daily-read", username: "dailyread", name: "The Daily Read", initials: "DR", avatarColor: 3, isOnline: true, unreadPosts: 1 },
  { id: "nusrat-jahan", username: "nusratnotes", name: "Nusrat Jahan", initials: "NJ", avatarColor: 4, isOnline: true, unreadPosts: 5 },
  { id: "essay-weekly", username: "essayweekly", name: "Essay Weekly", initials: "EW", avatarColor: 5, isOnline: false, unreadPosts: 0 },
  { id: "arif-karim", username: "arifreads", name: "Arif Karim", initials: "AK", avatarColor: 6, isOnline: false, unreadPosts: 2 },
  { id: "lit-journal-bd", username: "litjournalbd", name: "Lit Journal BD", initials: "LJ", avatarColor: 7, isOnline: false, unreadPosts: 0 },
  { id: "tanvir-rahman", username: "tanvirrahman", name: "Tanvir Rahman", initials: "TR", avatarColor: 8, isOnline: true, unreadPosts: 1 },
  { id: "bookish-minds", username: "bookishminds", name: "Bookish Minds", initials: "BM", avatarColor: 9, isOnline: true, unreadPosts: 4 },
  { id: "fahmida-nabi", username: "fahmidanabi", name: "Fahmida Nabi", initials: "FN", avatarColor: 10, isOnline: true, unreadPosts: 0 },
  { id: "pen-and-paper-co", username: "penandpaperco", name: "Pen & Paper Co", initials: "PP", avatarColor: 11, isOnline: false, unreadPosts: 2 },
  { id: "rahim-uddin", username: "rahimuddin", name: "Rahim Uddin", initials: "RU", avatarColor: 12, isOnline: false, unreadPosts: 0 },
];