"use client";

import Link from "next/link";
import { BookmarkFilledIcon, PencilIcon } from "@/components/ui/icons";
import { MobileWritersDrawer } from "@/components/layout/mobile-writers-drawer";
import { MessagesSystem } from "@/components/messages/messages-system";
import { NotificationsSystem } from "@/components/notifications/notifications-system";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { useState } from "react";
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
  const [isWritersOpen, setIsWritersOpen] = useState(false);

  return (
    <header className="fixed inset-x-0 top-0 z-nav h-16 border-b border-border bg-chrome shadow-[0_1px_4px_rgb(0_0_0/0.3)] md:sticky md:h-nav md:shadow-none">
      <nav
        aria-label="Primary"
        className="flex h-full w-full items-center justify-between gap-3 px-4 sm:gap-6 sm:px-12"
      >
        <Link
          href="/"
          className="hidden shrink-0 items-center gap-0 text-[30px] font-bold text-text focus-visible:ring-2 focus-visible:ring-accent md:flex"
        >
          <AnimatedBookLogo />
          <span>BOOKWEEN</span>
        </Link>
        <button type="button" aria-label="Toggle writers sidebar" aria-expanded={isWritersOpen} onClick={() => setIsWritersOpen((open) => !open)} className="-ml-2 flex min-w-0 shrink-0 items-center gap-0 text-[28px] font-bold tracking-[0.5px] text-text focus-visible:ring-2 focus-visible:ring-accent md:hidden">
          <AnimatedBookLogo isMobile />
          <span className="relative top-1">BOOKWEEN</span>
        </button>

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
        <div className="md:hidden"><ProfileMenu mobile /></div>
      </nav>
      <MobileWritersDrawer isOpen={isWritersOpen} onClose={() => setIsWritersOpen(false)} />
      {!hideMobileBottomNav && <MobileBottomNav />}
    </header>
  );
}
