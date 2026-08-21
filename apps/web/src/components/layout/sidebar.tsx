import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { ChevronRightIcon } from "@/components/ui/icons";
import { followedWriters } from "@/lib/fixtures/home-feed";

export function Sidebar() {
  return (
    <aside className="w-sidebar shrink-0 bg-chrome px-5 pt-14">
      <div className="mb-6 flex items-center justify-between">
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
        {followedWriters.map((writer) => (
          <li key={writer.id}>
            <Link
              href={`/@${writer.username}`}
              className="flex h-[70px] items-center gap-4 rounded-control text-[15px] font-medium text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Avatar initials={writer.initials} color={writer.color} size="md" />
              <span className="min-w-0 flex-1 truncate">{writer.name}</span>
              {writer.hasNew && (
                <span
                  aria-label="New post"
                  className="size-[7px] shrink-0 rounded-full bg-gold"
                />
              )}
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
