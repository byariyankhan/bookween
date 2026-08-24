"use client";

import { useState } from "react";
import { FeedGrid } from "@/components/feed/feed-grid";
import type { PostPreview } from "@/lib/types";
import { useMountedSession } from "@/lib/use-mounted-session";

type TabId = "articles" | "about" | "bookmarks";

export function ProfileTabs({
  name,
  bio,
  location,
  joinedLabel,
  posts: initialPosts,
  profileUserId,
}: {
  name: string;
  bio: string | null;
  location: string | null;
  joinedLabel: string;
  posts: PostPreview[];
  profileUserId: string;
}) {
  const [active, setActive] = useState<TabId>("articles");
  const [posts, setPosts] = useState(initialPosts);
  const { data: session, isPending } = useMountedSession();
  const isOwnProfile = !isPending && session?.user.id === profileUserId;

  const tabs: { id: TabId; label: string; mobileOnly?: boolean }[] = [
    { id: "articles", label: "Articles" },
    { id: "about", label: "About" },
    { id: "bookmarks", label: "Bookmarks", mobileOnly: true },
  ];

  return (
    <div className="mt-5 md:mt-8">
      <div className="border-t border-text-muted/15" />
      <div className="flex gap-8 md:gap-12">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActive(tab.id)}
            className={`${tab.mobileOnly ? "md:hidden" : ""} border-b-2 pb-3.5 pt-4 text-[14px] md:text-[15px] transition-colors ${
              active === tab.id
                ? "border-accent font-semibold text-text"
                : "border-transparent font-medium text-text-muted hover:text-text"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="border-b border-text-muted/15" />

      <div className="mt-6 md:mt-7">
        {active === "articles" ? (
          posts.length > 0 ? (
            <FeedGrid
              posts={posts}
              showAuthor={false}
              maxColumns={3}
              fromProfile
              showManageActions={isOwnProfile}
              onDelete={(postId) =>
                setPosts((current) => current.filter((post) => post.id !== postId))
              }
              onCoverImageChange={(postId, url) =>
                setPosts((current) =>
                  current.map((post) =>
                    post.id === postId ? { ...post, thumbnailUrl: url } : post,
                  ),
                )
              }
            />
          ) : (
            <p className="py-16 text-center text-sm text-text-muted">
              {name} hasn&apos;t published anything yet.
            </p>
          )
        ) : active === "about" ? (
          <dl className="max-w-[520px] space-y-5">
            <div>
              <dt className="text-xs text-text-muted">Bio</dt>
              <dd className="mt-1 text-sm leading-[22px] text-body">
                {bio || "No bio yet."}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Location</dt>
              <dd className="mt-1 text-sm text-body">{location || "No location set."}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Joined</dt>
              <dd className="mt-1 text-sm text-body">{joinedLabel}</dd>
            </div>
          </dl>
        ) : (
          <p className="py-16 text-center text-sm text-text-muted">
            Bookmarks are private to this reader.
          </p>
        )}
      </div>
    </div>
  );
}
