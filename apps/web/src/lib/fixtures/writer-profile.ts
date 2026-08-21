import type { PostPreview, WriterProfile } from "@/lib/types";
import { feedPosts, followedWriters } from "./home-feed";

const profileWriter = followedWriters[0];

export const writerProfiles: WriterProfile[] = [
  {
    id: profileWriter.id,
    username: profileWriter.username,
    name: profileWriter.name,
    initials: profileWriter.initials,
    color: profileWriter.color,
    location: "Dhaka, Bangladesh",
    isOnline: true,
    bio: "Writer, thinker, and eternal reader. Exploring the intersections of literature, technology, and human connection. Based in Dhaka.",
    stats: [
      { value: "47", label: "Articles" },
      { value: "2.3K", label: "Followers" },
      { value: "186", label: "Following" },
    ],
  },
];

export const writerPosts: Record<string, PostPreview[]> = {
  [profileWriter.username]: Array.from({ length: 6 }, (_, index) => ({
    ...(feedPosts[index % feedPosts.length] ?? feedPosts[0]),
    id: index === 0 ? "on-slow-reading" : `rahat-profile-${index + 1}`,
    author: profileWriter,
  })),
};

export function getWriterProfile(username: string): WriterProfile | undefined {
  return writerProfiles.find((profile) => profile.username === username);
}

export function getWriterPosts(username: string): PostPreview[] {
  return writerPosts[username] ?? [];
}
