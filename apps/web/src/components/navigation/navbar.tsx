"use client";

import Link from "next/link";
import { BookmarkFilledIcon, PencilIcon } from "@/components/ui/icons";
import { MessagesSystem } from "@/components/messages/messages-system";
import { NotificationsSystem } from "@/components/notifications/notifications-system";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { AnimatedBookLogo } from "./animated-book-logo";
import { ProfileMenu } from "./profile-menu";
import { SearchBox } from "./search-box";

type NavbarProps = {
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  hideSearch?: boolean;
  activeItem?: "bookmarks";
  // The write/editor page renders its own fixed mobile toolbar in this
  // space instead of the usual 5-tab bottom nav.
  hideMobileBottomNav?: boolean;
};

export function Navbar({
  searchPlaceholder = "Search in bookween",
  searchValue,
  onSearchChange,
  hideSearch = false,
  activeItem,
  hideMobileBottomNav = false,
}: NavbarProps = {}) {
  const isBookmarksActive = activeItem === "bookmarks";

  return (
    <header className="fixed inset-x-0 top-0 z-nav h-14 overflow-hidden border-b border-accent-hover/70 bg-[rgb(15_107_87/0.78)] shadow-[0_1px_4px_rgb(0_0_0/0.3)] backdrop-blur-md md:sticky md:h-nav md:border-border md:bg-chrome md:shadow-none">
      <span aria-hidden="true" className="mobile-nav-light-leak pointer-events-none absolute inset-0 md:hidden" />
      <nav
        aria-label="Primary"
        className="relative z-10 flex h-full w-full items-center justify-between gap-3 px-4 sm:gap-6 sm:px-12"
      >
        <Link
          href="/"
          className="hidden shrink-0 items-center gap-0 text-[30px] font-bold text-text focus-visible:ring-2 focus-visible:ring-accent md:flex"
        >
          <AnimatedBookLogo />
          <span>BOOKWEEN</span>
        </Link>
        <Link href="/" aria-label="Bookween home" className="-ml-1 flex min-w-0 shrink-0 items-center gap-0 text-[21px] font-bold tracking-normal text-text focus-visible:ring-2 focus-visible:ring-accent md:hidden">
          <AnimatedBookLogo className="h-8 w-10" />
          <span><span className="text-[23px]">B</span>ookween</span>
        </Link>

        <div className="ml-auto hidden shrink-0 items-center gap-2.5 sm:gap-4 md:flex">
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
            className="btn-primary inline-flex h-10 items-center gap-1.5 rounded-pill px-4 text-[15px] font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent"
          >
            <PencilIcon className="size-3.5" aria-hidden="true" />
            <span>Write</span>
          </Link>

          <ProfileMenu />
        </div>
        <div className="ml-auto flex items-center gap-2 md:hidden">
          <NotificationsSystem />
          <ProfileMenu mobile />
        </div>
      </nav>
      {!hideMobileBottomNav && <MobileBottomNav />}
    </header>
  );
}
