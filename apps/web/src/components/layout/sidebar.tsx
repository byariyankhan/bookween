import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { ChevronRightIcon } from "@/components/ui/icons";
import { followedSidebarWriters } from "@/lib/fixtures/sidebar-writers";

export function Sidebar() {
  return (
    <aside className="w-[270px] shrink-0 bg-transparent px-4 pt-4">
      <div className="flex h-10 items-center justify-between px-3">
        <h2 className="text-base font-semibold text-text">Writers you follow</h2>
        <Link
          href="/following"
          aria-label="See all writers you follow"
          className="text-text-muted transition-colors hover:text-text"
        >
          <ChevronRightIcon className="size-4" />
        </Link>
      </div>

      <ul className="flex flex-col gap-0">
        {followedSidebarWriters.map((writer) => (
          <li key={writer.id}>
            <Link
              href={`/@${writer.username}`}
              aria-label={`${writer.name}${writer.unreadPosts > 0 ? `, ${writer.unreadPosts} new posts` : ""}${writer.isOnline ? ", online" : ""}`}
              className="writer-row flex h-[52px] items-center gap-3 rounded-control px-3 text-[13px] text-text hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <span className="relative inline-flex size-9 shrink-0 overflow-visible">
                <Avatar initials={writer.initials} color={writer.avatarColor} size="md" />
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
              <span className="min-w-0 flex-1 truncate">{writer.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
