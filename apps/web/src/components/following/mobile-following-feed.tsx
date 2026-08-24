"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FeedGrid } from "@/components/feed/feed-grid";
import { Navbar } from "@/components/navigation/navbar";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { PostPreview } from "@/lib/types";
import { useFollowedWriters } from "@/lib/use-followed-writers";

function WriterAvatar({
  writer,
}: {
  writer: ReturnType<typeof useFollowedWriters>[number];
}) {
  return (
    <span className="relative inline-flex shrink-0">
      <UserAvatar
        name={writer.name}
        image={writer.image}
        initials={writer.initials}
        color={writer.color}
        className={`size-12 text-sm ${writer.unreadPosts > 0 ? "ring-2 ring-accent ring-offset-2 ring-offset-canvas" : ""}`}
      />
      {writer.unreadPosts > 0 && (
        <span className="absolute -left-1.5 -top-1.5 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold leading-4 text-text">
          {writer.unreadPosts > 99 ? "99+" : writer.unreadPosts}
        </span>
      )}
      {writer.isOnline && (
        <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-canvas bg-online" />
      )}
    </span>
  );
}

export function MobileFollowingFeed() {
  const writers = useFollowedWriters();
  // The feed itself: recent articles by the writers this user follows
  // (real posts via /api/following/feed — the avatar strip alone was the
  // whole page before, a founder-reported gap).
  const [posts, setPosts] = useState<PostPreview[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/following/feed")
      .then((response) =>
        response.ok ? (response.json() as Promise<{ posts: PostPreview[] }>) : null,
      )
      .then((data) => {
        if (!cancelled && data) setPosts(data.posts);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-canvas text-text">
      <Navbar />

      <main className="min-h-screen pb-20 md:hidden">
        <section aria-labelledby="following-title" className="pt-3">
          <h1
            id="following-title"
            className="px-4 text-[11px] font-bold uppercase leading-4 tracking-[1px] text-text-muted"
          >
            Writers you follow
          </h1>

          {writers.length > 0 ? (
            <div className="mt-4 flex gap-5 overflow-x-auto px-6 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {writers.map((writer) => {
                const content = (
                  <span className="flex w-12 flex-col items-center gap-1.5">
                    <WriterAvatar writer={writer} />
                    <span className="w-full truncate text-center text-[11px] leading-4 text-text-muted">
                      {writer.name.split(" ")[0]}
                    </span>
                  </span>
                );

                return writer.profileHref ? (
                  <Link
                    key={writer.id}
                    href={writer.profileHref}
                    aria-label={writer.name}
                    className="shrink-0 focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {content}
                  </Link>
                ) : (
                  <span key={writer.id} className="shrink-0">
                    {content}
                  </span>
                );
              })}
            </div>
          ) : (
            <p className="px-4 pt-4 text-sm text-text-muted">
              Writers you follow will appear here.
            </p>
          )}
        </section>

        <section aria-labelledby="following-feed-title" className="mt-6 px-4">
          <h2
            id="following-feed-title"
            className="text-[11px] font-bold uppercase leading-4 tracking-[1px] text-text-muted"
          >
            Latest from your writers
          </h2>
          <div className="mt-4">
            {posts === null ? (
              <p className="text-sm text-text-muted">Loading articles…</p>
            ) : posts.length > 0 ? (
              <FeedGrid posts={posts} />
            ) : (
              <p className="text-sm text-text-muted">
                {writers.length > 0
                  ? "The writers you follow haven't published anything yet."
                  : "Follow writers to see their latest articles here."}
              </p>
            )}
          </div>
        </section>
      </main>

      <main className="hidden min-h-screen px-10 pt-28 md:block">
        <h1 className="text-2xl font-bold text-text">Writers you follow</h1>
        <p className="mt-2 text-sm text-text-muted">
          Open this page on mobile to browse your following feed.
        </p>
      </main>
    </div>
  );
}
