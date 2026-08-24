"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  BookmarkFilledIcon,
  ChevronDownIcon,
  EyeIcon,
  MessageCircleIcon,
  SearchIcon,
  ThumbsUpIcon,
} from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { MembersOnlyBadge } from "@/components/article/members-only-badge";
import type { BookmarkedPost } from "@/lib/fixtures/bookmarks";

const filters = ["All", "Articles", "Poetry", "Essays"] as const;
type Filter = (typeof filters)[number];
type SortOrder = "recent" | "oldest" | "title";

function formatCount(value: number) {
  return value >= 1000 ? `${Number((value / 1000).toFixed(1))}K` : String(value);
}

export function MobileBookmarksPage({
  posts,
  onRemoveBookmark,
}: {
  posts: BookmarkedPost[];
  onRemoveBookmark: (postId: string) => void;
}) {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState<Filter>("All");
  const [sortOrder, setSortOrder] = useState<SortOrder>("recent");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const visiblePosts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const matchingPosts = posts.filter((post) => {
      const matchesFilter =
        activeFilter === "All" ||
        (activeFilter === "Articles" && post.topic !== "Poetry") ||
        post.topic.toLowerCase() === activeFilter.toLowerCase();
      const matchesQuery =
        !normalizedQuery ||
        post.title.toLowerCase().includes(normalizedQuery) ||
        post.author.name.toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });

    return [...matchingPosts].sort((left, right) => {
      if (sortOrder === "title") return left.title.localeCompare(right.title);
      const timeDifference =
        new Date(left.bookmarkedAt).getTime() - new Date(right.bookmarkedAt).getTime();
      return sortOrder === "recent" ? -timeDifference : timeDifference;
    });
  }, [activeFilter, posts, query, sortOrder]);

  return (
    <main className="fixed inset-0 overflow-y-auto bg-canvas md:hidden">
      <header className="sticky top-0 z-[100] flex h-14 items-center justify-between border-b border-border bg-chrome px-4">
        <button
          type="button"
          aria-label="Back"
          onClick={() => router.back()}
          className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <h1 className="text-base font-bold text-text">Bookmarks</h1>
        <button
          type="button"
          aria-label="Search bookmarks"
          aria-expanded={isSearchOpen}
          onClick={() => setIsSearchOpen((current) => !current)}
          className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <SearchIcon className="size-5" aria-hidden="true" />
        </button>
      </header>

      {isSearchOpen && (
        <div className="border-b border-border bg-chrome px-4 py-3">
          <label className="flex h-10 items-center gap-2 rounded-control bg-input px-3 text-text-muted">
            <SearchIcon className="size-4" aria-hidden="true" />
            <span className="sr-only">Search saved articles</span>
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search saved articles"
              className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
            />
          </label>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto border-b border-border px-4 py-3">
        {filters.map((filter) => {
          const isActive = filter === activeFilter;
          return (
            <button
              key={filter}
              type="button"
              onClick={() => setActiveFilter(filter)}
              className={`h-7 shrink-0 rounded-pill px-3 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                isActive
                  ? "border border-accent/30 bg-accent/15 font-semibold text-text"
                  : "border border-border bg-transparent font-medium text-text-muted"
              }`}
            >
              {filter}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between px-4 pb-3 pt-2.5">
        <p className="text-xs text-text-muted">{posts.length} saved articles</p>
        <label className="relative flex items-center text-xs text-text-muted">
          <span className="mr-1">Sort by</span>
          <select
            aria-label="Sort saved articles"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value as SortOrder)}
            className="appearance-none bg-transparent py-1 pr-5 text-xs text-text-muted outline-none"
          >
            <option value="recent">Recent</option>
            <option value="oldest">Oldest</option>
            <option value="title">Title</option>
          </select>
          <ChevronDownIcon className="pointer-events-none absolute right-0 size-3.5" aria-hidden="true" />
        </label>
      </div>

      <div className="space-y-3 px-4 pb-8">
        {visiblePosts.map((post) => (
          <article key={post.id} className="overflow-hidden rounded-card bg-surface">
            <Link href={`/p/${post.id}`} aria-label={post.title} className="group block focus-visible:ring-2 focus-visible:ring-accent">
              <div
                className="relative aspect-[1.82] bg-cover bg-center"
                style={{
                  backgroundColor: post.thumbnailTone ?? "#172331",
                  backgroundImage: post.thumbnailUrl ? `url(${post.thumbnailUrl})` : undefined,
                }}
              >
                {!post.thumbnailUrl && <div className="absolute inset-0 bg-black/10" />}
                <span
                  className={`absolute bottom-2 rounded bg-black/75 px-2 py-1 text-[11px] font-medium text-text ${post.visibility === "members" ? "left-2" : "right-2"}`}
                >
                  {post.readMinutes} min
                </span>
                {post.visibility === "members" && (
                  <span className="absolute bottom-2 right-2">
                    <MembersOnlyBadge />
                  </span>
                )}
              </div>
            </Link>

            <div className="relative px-3 pb-3 pt-2.5">
              <button
                type="button"
                aria-label={`Remove ${post.title} from bookmarks`}
                onClick={() => onRemoveBookmark(post.id)}
                className="absolute bottom-3 right-3 flex size-7 items-center justify-center text-accent focus-visible:ring-2 focus-visible:ring-accent"
              >
                <BookmarkFilledIcon className="h-[17px] w-3.5" aria-hidden="true" />
              </button>
              <Link href={`/p/${post.id}`} className="block pr-9 focus-visible:ring-2 focus-visible:ring-accent">
                <h2 className="truncate text-[15px] font-semibold text-accent">{post.title}</h2>
              </Link>
              <div className="mt-2 flex items-center gap-2">
                <UserAvatar
                  name={post.author.name}
                  image={post.author.image}
                  initials={post.author.initials}
                  color={post.author.color}
                  className="size-6 text-[10px]"
                />
                <span className="min-w-0 truncate text-xs text-text-muted">{post.author.name}</span>
              </div>
              <div className="mt-2 flex items-center gap-2.5 text-[11px] text-text-muted">
                <span className="inline-flex items-center gap-1"><EyeIcon className="size-3" aria-hidden="true" />{formatCount(post.stats.views)}</span>
                <span className="inline-flex items-center gap-1"><ThumbsUpIcon className="size-3" aria-hidden="true" />{formatCount(post.stats.likes)}</span>
                <span className="inline-flex items-center gap-1"><MessageCircleIcon className="size-3" aria-hidden="true" />{formatCount(post.stats.comments)}</span>
                <span className="truncate">{post.publishedAt}</span>
              </div>
            </div>
          </article>
        ))}

        {visiblePosts.length === 0 && (
          <p className="py-16 text-center text-sm text-text-muted">
            No saved articles found.
          </p>
        )}
      </div>
    </main>
  );
}
