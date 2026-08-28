"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookmarkFilledIcon, PencilIcon, UsersIcon } from "@/components/ui/icons";
import { MessagesSystem } from "@/components/messages/messages-system";
import { NotificationsSystem } from "@/components/notifications/notifications-system";
import { VerifyAuthorSheet } from "@/components/verification/verify-author-sheet";
import { useWriteGate } from "@/lib/use-write-gate";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { AnimatedBookLogo } from "./animated-book-logo";
import { ProfileMenu } from "./profile-menu";
import { SearchBox } from "./search-box";

type NavbarProps = {
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  hideSearch?: boolean;
  activeItem?: "bookmarks" | "following";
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
  const isFollowingActive = activeItem === "following";
  const { openWrite, isVerifyOpen, closeVerify } = useWriteGate();
  const router = useRouter();

  return (
    <header className="fixed inset-x-0 top-0 z-nav h-14 border-b border-border bg-chrome shadow-[0_1px_4px_rgb(0_0_0/0.3)] md:sticky md:h-nav md:shadow-none">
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
              // Pages that take the box over as a live filter (e.g.
              // /bookmarks) keep their own behavior; everywhere else,
              // Enter runs a real site search.
              onSubmit={
                onSearchChange
                  ? undefined
                  : (query) =>
                      router.push(
                        query ? `/search?q=${encodeURIComponent(query)}` : "/search",
                      )
              }
            />
          )}

          <MessagesSystem />
          <NotificationsSystem />
          {/* Section 03's two nav frames disagree with each other — 890:3
              draws five centre text links and no search box, 896:2 a 360px
              search box and no links — but both name **Following**, and the
              desktop navbar had no entry for it at all: the only way there
              was the arrow on the home sidebar's heading, which 03.01 then
              deletes. Added here rather than rebuilding the bar to either
              frame, since neither is the bar this app actually has. */}
          <Link
            href="/following"
            aria-label="Following"
            aria-current={isFollowingActive ? "page" : undefined}
            className={`hidden size-10 items-center justify-center rounded-control transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-accent md:inline-flex ${
              isFollowingActive ? "text-accent" : "text-text"
            }`}
          >
            <UsersIcon className="size-[18px]" aria-hidden="true" />
          </Link>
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

          {/* Same gate as the mobile Write tab (useWriteGate): verified
              writers open the editor, everyone else gets the
              apply-for-verification sheet — previously this was a bare
              link, so desktop skipped the gate the mobile tab enforced. */}
          <button
            type="button"
            onClick={openWrite}
            className="btn-primary inline-flex h-10 items-center gap-1.5 rounded-pill px-4 text-[15px] font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent"
          >
            <PencilIcon className="size-3.5" aria-hidden="true" />
            <span>Write</span>
          </button>

          <ProfileMenu />
        </div>
        <div className="ml-auto flex items-center gap-2 md:hidden">
          <NotificationsSystem />
          <ProfileMenu mobile />
        </div>
      </nav>
      {isVerifyOpen && <VerifyAuthorSheet onClose={closeVerify} />}
      {!hideMobileBottomNav && <MobileBottomNav />}
    </header>
  );
}
