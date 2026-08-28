"use client";

import Link from "next/link";
import { WriterBadge } from "@/components/verification/writer-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useFollowedWriters } from "@/lib/use-followed-writers";

export function Sidebar() {
  const writers = useFollowedWriters();

  // 03.02's Followed Writers Sidebar (896:25): 252 wide, its content inset
  // 16 from the edge, 52px rows on a 60px pitch. The rows and the heading
  // carry a -mx-2/px-2 so their hover fill is wider than the text without
  // pushing the text past the frame's 16px inset.
  return (
    <aside className="w-[252px] shrink-0 bg-transparent px-4 pt-7">
      {/* The heading links to /following (the desktop-following-feed
          frame's "Following →" header) — the desktop entry point to the
          following feed, which mobile reaches from its bottom nav. */}
      <Link
        href="/following"
        className="group -mx-2 flex h-10 items-center justify-between rounded-control px-2 transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
      >
        <h2 className="text-base font-semibold text-text">Writers you follow</h2>
        <span
          aria-hidden="true"
          className="text-text-muted transition-colors group-hover:text-text"
        >
          →
        </span>
      </Link>

      {writers.length === 0 ? (
        <p className="py-2 text-[13px] text-text-muted">
          Writers you follow will show up here.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {writers.map((writer) => {
            const row = (
              <div
                aria-label={`${writer.name}${writer.unreadPosts > 0 ? `, ${writer.unreadPosts} new posts` : ""}${writer.isOnline ? ", online" : ""}`}
                className="writer-row -mx-2 flex h-[52px] items-center gap-3 rounded-control px-2 text-[13px] text-text"
              >
                <span className="relative inline-flex size-9 shrink-0 overflow-visible">
                  <UserAvatar
                    name={writer.name}
                    image={writer.image}
                    initials={writer.initials}
                    color={writer.color}
                    className="size-9 text-xs"
                  />
                  {writer.unreadPosts > 0 && (
                    <span aria-hidden="true" className="posts-badge absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold leading-none text-text">
                      {writer.unreadPosts > 99 ? "99+" : writer.unreadPosts}
                    </span>
                  )}
                  {writer.isOnline && (
                    <span aria-hidden="true" className="active-dot absolute -bottom-0.5 -right-0.5 flex size-3 items-center justify-center rounded-full bg-canvas">
                      <span className="size-2 rounded-full bg-online" />
                    </span>
                  )}
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-1.5"><span className="truncate">{writer.name}</span><WriterBadge slug={writer.badgeSlug} className="size-3.5" /></span>
              </div>
            );

            return (
              <li key={writer.id}>
                {writer.profileHref ? <Link href={writer.profileHref}>{row}</Link> : row}
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
