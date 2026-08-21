"use client";

import Link from "next/link";
import { BookIcon, BookmarkFilledIcon, PencilIcon } from "@/components/ui/icons";
import { MessagesSystem } from "@/components/messages/messages-system";
import { NotificationsSystem } from "@/components/notifications/notifications-system";
import { ProfileMenu } from "./profile-menu";
import { SearchBox } from "./search-box";

type NavbarProps = {
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  hideSearch?: boolean;
  activeItem?: "bookmarks";
};

export function Navbar({
  searchPlaceholder = "Search in bookween",
  searchValue,
  onSearchChange,
  hideSearch = false,
  activeItem,
}: NavbarProps = {}) {
  const isBookmarksActive = activeItem === "bookmarks";

  return (
    <header className="sticky top-0 z-nav h-nav border-b border-border bg-chrome">
      <nav
        aria-label="Primary"
        className="flex h-full w-full items-center gap-3 px-6 sm:gap-6 sm:px-12"
      >
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 text-2xl font-bold text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <BookIcon className="size-6 text-accent" aria-hidden="true" />
          <span className="max-[480px]:hidden">bookween</span>
        </Link>

        <div className="ml-auto flex shrink-0 items-center gap-2.5 sm:gap-4">
          {!hideSearch && (
            <SearchBox
              className="hidden sm:block"
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={onSearchChange}
            />
          )}

          <MessagesSystem />
          <NotificationsSystem />
          <Link
            href="/bookmarks"
            aria-label="Bookmarks"
            aria-current={isBookmarksActive ? "page" : undefined}
            className={`hidden size-10 items-center justify-center rounded-control transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-accent md:inline-flex ${
              isBookmarksActive ? "text-accent" : "text-text"
            }`}
          >
            <BookmarkFilledIcon className="size-[17px]" aria-hidden="true" />
          </Link>

          <Link
            href="/write"
            className="inline-flex h-10 items-center gap-1.5 rounded-pill bg-accent px-4 text-[15px] font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <PencilIcon className="size-3.5" aria-hidden="true" />
            <span>Write</span>
          </Link>

          <ProfileMenu />
        </div>
      </nav>
    </header>
  );
}
