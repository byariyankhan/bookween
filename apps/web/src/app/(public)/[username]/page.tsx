import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navigation/navbar";
import { WriterProfilePage } from "@/components/profile/writer-profile-page";
import {
  getWriterPosts,
  getWriterProfile,
  writerProfiles,
} from "@/lib/fixtures/writer-profile";
import type { ProfileTab } from "@/components/profile/profile-tabs";

const validTabs = ["articles", "about", "bookmarks"] as const;

function normalizeUsername(segment: string) {
  const decoded = decodeURIComponent(segment);
  return decoded.startsWith("@") ? decoded.slice(1) : "";
}

function normalizeTab(value: string | string[] | undefined): ProfileTab {
  const tab = Array.isArray(value) ? value[0] : value;
  return validTabs.includes(tab as ProfileTab) ? (tab as ProfileTab) : "articles";
}

export function generateStaticParams() {
  return writerProfiles.map((profile) => ({
    username: `@${profile.username}`,
  }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[username]">): Promise<Metadata> {
  const { username: usernameSegment } = await params;
  const username = normalizeUsername(usernameSegment);
  const profile = getWriterProfile(username);

  if (!profile) {
    return {
      title: "Writer not found",
    };
  }

  return {
    title: `${profile.name} (@${profile.username})`,
    description: profile.bio,
  };
}

export default async function WriterRoute({
  params,
  searchParams,
}: PageProps<"/[username]">) {
  const { username: usernameSegment } = await params;
  const username = normalizeUsername(usernameSegment);
  const profile = getWriterProfile(username);

  if (!profile) {
    notFound();
  }

  const activeTab = normalizeTab((await searchParams).tab);
  const posts = getWriterPosts(profile.username);

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <WriterProfilePage profile={profile} posts={posts} activeTab={activeTab} />
    </div>
  );
}
