"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { ArticleCard } from "@/components/feed/post-card";
import { Navbar } from "@/components/navigation/navbar";
import { BookmarkFilledIcon } from "@/components/ui/icons";
import type { BookmarkedPost, BookmarkFolder } from "@/lib/fixtures/bookmarks";
import { MobileBookmarksPage } from "./mobile-bookmarks-page";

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
    if (!isOpen) {
      return;
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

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
        className="relative w-full max-w-[390px] rounded-card border border-border bg-surface p-5 shadow-card"
      >
        <h2 className="text-xl font-bold text-text">Create folder</h2>
        <label className="mt-5 block text-sm font-medium text-body" htmlFor="folder-name">
          Folder Name
        </label>
        <input
          id="folder-name"
          value={folderName}
          onChange={(event) => onFolderNameChange(event.target.value)}
          placeholder="Folder name"
          autoFocus
          className="mt-2 h-12 w-full rounded-control border border-border bg-input px-4 text-sm text-text placeholder:text-text-muted/60 outline-none transition-colors focus:border-accent"
        />
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-control border border-border px-4 py-2 text-sm font-semibold text-body transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!folderName.trim()}
            className="rounded-control bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent"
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

export function BookmarksPage({
  initialPosts,
  initialFolders,
}: {
  initialPosts: BookmarkedPost[];
  initialFolders: BookmarkFolder[];
}) {
  const [posts, setPosts] = useState<BookmarkedPost[]>(initialPosts);
  const [folders, setFolders] = useState<BookmarkFolder[]>(initialFolders);
  const [activeFolderId, setActiveFolderId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [folderName, setFolderName] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim().toLowerCase());
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const visiblePosts = useMemo(() => {
    return posts.filter((post) => {
      const matchesFolder =
        activeFolderId === "all" || post.folderIds.includes(activeFolderId);
      const matchesSearch =
        !debouncedQuery ||
        post.title.toLowerCase().includes(debouncedQuery) ||
        post.author.name.toLowerCase().includes(debouncedQuery);

      return matchesFolder && matchesSearch;
    });
  }, [activeFolderId, debouncedQuery, posts]);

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

    if (!post) {
      return;
    }

    if (!window.confirm("Remove from bookmarks?")) {
      return;
    }

    // Optimistic — put it back if the request fails, rather than leaving the
    // UI showing "removed" for something still bookmarked server-side.
    setPosts((currentPosts) => currentPosts.filter((item) => item.id !== postId));

    const response = await fetch(`/api/bookmarks/${postId}`, { method: "DELETE" });
    if (!response.ok) {
      setPosts((currentPosts) => [...currentPosts, post]);
    }
  }

  // Toggle one folder membership for a bookmark — optimistic, rolled back
  // if the replace-memberships PUT fails.
  async function handleToggleFolder(postId: string, folderId: string) {
    const post = posts.find((item) => item.id === postId);
    if (!post) return;

    const nextFolderIds = post.folderIds.includes(folderId)
      ? post.folderIds.filter((id) => id !== folderId)
      : [...post.folderIds, folderId];

    setPosts((currentPosts) =>
      currentPosts.map((item) => (item.id === postId ? { ...item, folderIds: nextFolderIds } : item)),
    );

    const response = await fetch(`/api/bookmarks/${postId}/folders`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folderIds: nextFolderIds }),
    });
    if (!response.ok) {
      setPosts((currentPosts) =>
        currentPosts.map((item) =>
          item.id === postId ? { ...item, folderIds: post.folderIds } : item,
        ),
      );
    }
  }

  async function handleCreateFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = folderName.trim();

    if (!name) {
      return;
    }

    setFolderName("");
    setIsCreateOpen(false);

    const response = await fetch("/api/bookmarks/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) {
      return;
    }

    const created = (await response.json()) as { id: string; name: string };
    const newFolder: BookmarkFolder = { id: created.id, name: created.name, isSystem: false };

    setFolders((currentFolders) => [...currentFolders, newFolder]);
    setActiveFolderId(newFolder.id);
    updateFolderUrl(newFolder);
  }

  return (
    <>
      <MobileBookmarksPage posts={posts} onRemoveBookmark={handleRemoveBookmark} />

    <div className="hidden min-h-screen bg-canvas md:block">
      <Navbar
        activeItem="bookmarks"
        searchPlaceholder="Search bookmarks..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="mx-auto w-full max-w-[1720px] px-4 pb-16 pt-10 sm:px-10 lg:px-20">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[28px] font-bold leading-tight text-text">
              Bookmarks
            </h1>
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

        <div className="mt-[30px] flex gap-2 overflow-x-auto pb-1">
          {folders.map((folder) => {
            const isActive = activeFolderId === folder.id;

            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => handleFolderClick(folder)}
                className={`shrink-0 rounded-pill px-4 py-2 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                  isActive
                    ? "bg-accent font-semibold text-accent-contrast"
                    : "bg-surface font-medium text-text-muted hover:bg-surface-hover"
                }`}
              >
                {folder.name}
              </button>
            );
          })}
        </div>

        <div className="mt-[30px]">
          {visiblePosts.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {visiblePosts.map((post) => (
                <div key={post.id}>
                  <ArticleCard
                    post={post}
                    size="bookmark"
                    showBookmarkAction
                    onBookmarkRemove={handleRemoveBookmark}
                  />
                  {/* Real folder membership toggles (0035) — click a chip
                      to file/unfile this bookmark in that folder. Only
                      shown once the user has created at least one folder. */}
                  {folders.some((folder) => !folder.isSystem) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {folders
                        .filter((folder) => !folder.isSystem)
                        .map((folder) => {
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
            <EmptyState />
          )}
        </div>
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
    </>
  );
}
