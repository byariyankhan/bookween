"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, ChevronDownIcon, SearchIcon } from "@/components/ui/icons";
import { ArticleCard } from "@/components/feed/post-card";
import type { BookmarkedPost } from "@/lib/fixtures/bookmarks";

const filters = ["All", "Articles", "Poetry", "Essays"] as const;
type Filter = (typeof filters)[number];
type SortOrder = "recent" | "oldest" | "title";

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
          <ArticleCard
            key={post.id}
            post={post}
            showBookmarkAction
            onBookmarkRemove={onRemoveBookmark}
          />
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
