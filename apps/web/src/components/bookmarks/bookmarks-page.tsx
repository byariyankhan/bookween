"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { ArticleCard } from "@/components/feed/post-card";
import { Navbar } from "@/components/navigation/navbar";
import {
  ArrowLeftIcon,
  BookmarkFilledIcon,
  ChevronDownIcon,
  SearchIcon,
} from "@/components/ui/icons";
import type { BookmarkedPost, BookmarkFolder } from "@/lib/fixtures/bookmarks";

type SortOrder = "recent" | "oldest" | "title";

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function FolderModal({
  isOpen,
  folderName,
  onFolderNameChange,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  folderName: string;
  onFolderNameChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  useEffect(() => {
    if (!isOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 px-4">
      <button
        type="button"
        aria-label="Close create folder modal"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <form
        onSubmit={onSubmit}
        className="relative z-10 w-full max-w-[380px] rounded-card border border-border bg-surface p-5"
      >
        <h2 className="text-lg font-bold text-text">Create folder</h2>
        <input
          autoFocus
          value={folderName}
          maxLength={60}
          onChange={(event) => onFolderNameChange(event.target.value)}
          placeholder="Folder name"
          className="mt-4 h-11 w-full rounded-control border border-border bg-input px-3.5 text-sm text-text outline-none focus:border-accent placeholder:text-text-muted"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-control px-4 text-sm font-semibold text-text-muted hover:text-text"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!folderName.trim()}
            className="h-10 rounded-control bg-accent px-4 text-sm font-semibold text-accent-contrast disabled:opacity-50"
          >
            Create
          </button>
        </div>
      </form>
    </div>
  );
}

function EmptyState() {
  return (
    <section className="flex min-h-[360px] flex-col items-center justify-center rounded-card border border-dashed border-border bg-surface/40 px-6 text-center">
      <BookmarkFilledIcon className="h-12 w-9 text-text-muted" aria-hidden="true" />
      <h2 className="mt-5 text-xl font-bold text-text">No saved articles yet</h2>
      <p className="mt-2 max-w-[320px] text-sm leading-6 text-text-muted">
        Start bookmarking articles you want to read later.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-control bg-accent px-5 py-2.5 text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
      >
        Explore Articles
      </Link>
    </section>
  );
}

// ONE component for both breakpoints, replacing a desktop page that
// rendered a separate `mobile-bookmarks-page.tsx` beside itself.
//
// The two did not merely look different — they disagreed about what
// bookmarks ARE. The mobile tree filtered by a hardcoded list of topics
// ("All / Articles / Poetry / Essays") matched against `post.topic`, so a
// reader on a phone could not see or use the folders they had actually
// created, and two of the four chips matched nothing on most accounts.
// Folders are real rows (migration 0035); they are what both breakpoints
// show now.
export function BookmarksPage({
  initialPosts,
  initialFolders,
}: {
  initialPosts: BookmarkedPost[];
  initialFolders: BookmarkFolder[];
}) {
  const router = useRouter();
  const [posts, setPosts] = useState<BookmarkedPost[]>(initialPosts);
  const [folders, setFolders] = useState<BookmarkFolder[]>(initialFolders);
  const [activeFolderId, setActiveFolderId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("recent");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [folderName, setFolderName] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim().toLowerCase());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const visiblePosts = useMemo(() => {
    const matching = posts.filter((post) => {
      const matchesFolder = activeFolderId === "all" || post.folderIds.includes(activeFolderId);
      const matchesSearch =
        !debouncedQuery ||
        post.title.toLowerCase().includes(debouncedQuery) ||
        post.author.name.toLowerCase().includes(debouncedQuery);
      return matchesFolder && matchesSearch;
    });

    // Sorting came from the mobile tree only; it is useful at any width.
    return [...matching].sort((left, right) => {
      if (sortOrder === "title") return left.title.localeCompare(right.title);
      const difference =
        new Date(left.bookmarkedAt).getTime() - new Date(right.bookmarkedAt).getTime();
      return sortOrder === "recent" ? -difference : difference;
    });
  }, [activeFolderId, debouncedQuery, posts, sortOrder]);

  function updateFolderUrl(folder: BookmarkFolder) {
    const nextUrl = new URL(window.location.href);
    if (folder.id === "all") {
      nextUrl.searchParams.delete("folder");
    } else {
      nextUrl.searchParams.set("folder", slugify(folder.name));
    }
    window.history.replaceState(null, "", `${nextUrl.pathname}${nextUrl.search}`);
  }

  function handleFolderClick(folder: BookmarkFolder) {
    setActiveFolderId(folder.id);
    updateFolderUrl(folder);
  }

  async function handleRemoveBookmark(postId: string) {
    const post = posts.find((item) => item.id === postId);
    if (!post) return;
    if (!window.confirm("Remove from bookmarks?")) return;

    // Optimistic — put it back if the request fails, rather than leaving
    // the UI showing "removed" for something still bookmarked server-side.
    setPosts((current) => current.filter((item) => item.id !== postId));

    const response = await fetch(`/api/bookmarks/${postId}`, { method: "DELETE" });
    if (!response.ok) {
      setPosts((current) => [...current, post]);
    }
  }

  // Toggle one folder membership — optimistic, rolled back if the
  // replace-memberships PUT fails.
  async function handleToggleFolder(postId: string, folderId: string) {
    const post = posts.find((item) => item.id === postId);
    if (!post) return;

    const nextFolderIds = post.folderIds.includes(folderId)
      ? post.folderIds.filter((id) => id !== folderId)
      : [...post.folderIds, folderId];

    setPosts((current) =>
      current.map((item) => (item.id === postId ? { ...item, folderIds: nextFolderIds } : item)),
    );

    const response = await fetch(`/api/bookmarks/${postId}/folders`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folderIds: nextFolderIds }),
    });
    if (!response.ok) {
      setPosts((current) =>
        current.map((item) =>
          item.id === postId ? { ...item, folderIds: post.folderIds } : item,
        ),
      );
    }
  }

  async function handleCreateFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = folderName.trim();
    if (!name) return;

    setFolderName("");
    setIsCreateOpen(false);

    const response = await fetch("/api/bookmarks/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) return;

    // Waits for the server's real id: a locally-invented one cannot be used
    // to file anything, so a failed request must not leave a folder chip
    // sitting there.
    const created = (await response.json()) as { id: string; name: string };
    const newFolder: BookmarkFolder = { id: created.id, name: created.name, isSystem: false };

    setFolders((current) => [...current, newFolder]);
    setActiveFolderId(newFolder.id);
    updateFolderUrl(newFolder);
  }

  const ownFolders = folders.filter((folder) => !folder.isSystem);

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas">
      <header className="sticky top-0 z-[100] flex h-14 items-center justify-between border-b border-border bg-chrome px-4 md:hidden">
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

      {/* Desktop searches from the navbar's own box; a phone has no navbar
          here, so the header's magnifier opens this one. Both write the
          same state. */}
      {isSearchOpen && (
        <div className="border-b border-border bg-chrome px-4 py-3 md:hidden">
          <label className="flex h-10 items-center gap-2 rounded-control bg-input px-3 text-text-muted">
            <SearchIcon className="size-4" aria-hidden="true" />
            <span className="sr-only">Search saved articles</span>
            <input
              autoFocus
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search saved articles"
              className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
            />
          </label>
        </div>
      )}

      <div className="hidden md:block">
        <Navbar
          activeItem="bookmarks"
          searchPlaceholder="Search bookmarks..."
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
        />
      </div>

      <main className="px-4 pb-16 md:mx-auto md:w-full md:max-w-[1720px] md:px-10 md:pt-10 lg:px-20">
        <div className="hidden flex-col gap-5 md:flex md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-[28px] font-bold leading-tight text-text">Bookmarks</h1>
            <p className="mt-1.5 text-sm leading-5 text-text-muted">
              {posts.length} saved articles
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex h-[42px] w-fit items-center gap-2 rounded-control bg-accent px-4 text-[13px] font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="text-base font-bold leading-none" aria-hidden="true">
              +
            </span>
            <span>Create Folder</span>
          </button>
        </div>

        {/* The reader's real folders, on both breakpoints. */}
        <div className="-mx-4 flex gap-2 overflow-x-auto border-b border-border px-4 py-3 md:mx-0 md:mt-[30px] md:border-0 md:px-0 md:pb-1">
          {folders.map((folder) => {
            const isActive = activeFolderId === folder.id;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => handleFolderClick(folder)}
                className={`h-7 shrink-0 rounded-pill px-3 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-accent md:h-auto md:px-4 md:py-2 md:text-[13px] ${
                  isActive
                    ? "border border-accent/30 bg-accent/15 font-semibold text-text md:border-0 md:bg-accent md:text-accent-contrast"
                    : "border border-border font-medium text-text-muted md:border-0 md:bg-surface md:hover:bg-surface-hover"
                }`}
              >
                {folder.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pb-3 pt-2.5 md:pt-6">
          <p className="text-xs text-text-muted md:hidden">{posts.length} saved articles</p>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="text-xs font-semibold text-accent md:hidden"
          >
            + New folder
          </button>
          <label className="relative ml-auto flex items-center text-xs text-text-muted">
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

        {posts.length === 0 ? (
          <EmptyState />
        ) : visiblePosts.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 pb-8 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
            {visiblePosts.map((post) => (
              <div key={post.id}>
                <ArticleCard
                  post={post}
                  showBookmarkAction
                  onBookmarkRemove={handleRemoveBookmark}
                />
                {/* File this bookmark into a folder. Only shown once the
                    reader has made one — there is nothing to file into
                    otherwise. */}
                {ownFolders.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {ownFolders.map((folder) => {
                      const isMember = post.folderIds.includes(folder.id);
                      return (
                        <button
                          key={folder.id}
                          type="button"
                          aria-pressed={isMember}
                          onClick={() => void handleToggleFolder(post.id, folder.id)}
                          className={`rounded-pill border px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                            isMember
                              ? "border-accent bg-accent/15 text-accent"
                              : "border-border text-text-muted hover:text-text"
                          }`}
                        >
                          {folder.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="py-16 text-center text-sm text-text-muted">No saved articles found.</p>
        )}
      </main>

      <FolderModal
        isOpen={isCreateOpen}
        folderName={folderName}
        onFolderNameChange={setFolderName}
        onClose={() => {
          setFolderName("");
          setIsCreateOpen(false);
        }}
        onSubmit={handleCreateFolder}
      />
    </div>
  );
}
