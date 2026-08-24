"use client";

import Link from "next/link";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import {
  BookmarkIcon,
  ChevronRightIcon,
  FlagIcon,
  GearIcon,
  HelpCircleIcon,
  InfoCircleIcon,
  LightbulbIcon,
  LogOutIcon,
  MonetizationIcon,
  PencilIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";

export function MobileProfilePopup({
  name,
  image,
  profileCode,
  isSigningOut,
  onClose,
  onSignOut,
}: {
  name: string;
  image?: string | null;
  profileCode: string | null;
  isSigningOut: boolean;
  onClose: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[220] md:hidden">
      <button
        type="button"
        aria-label="Close profile menu"
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <MobileBottomSheet
        ariaLabel="Your profile menu"
        onClose={onClose}
        className="absolute inset-x-0 bottom-0 max-h-[calc(100dvh-16px)] overflow-y-auto rounded-t-[20px] bg-surface pt-9 shadow-[0_-12px_32px_rgb(0_0_0/0.35)]"
      >
        {profileCode ? (
          <Link
            href={`/id/${profileCode}`}
            onClick={onClose}
            className="mt-6 flex items-center gap-3 px-6 pb-5 focus-visible:ring-2 focus-visible:ring-accent"
          >
            <UserAvatar name={name} image={image} className="size-12 text-sm" />
            <span className="truncate text-[17px] font-semibold text-text">{name}</span>
          </Link>
        ) : (
          <div className="mt-6 flex items-center gap-3 px-6 pb-5">
            <UserAvatar name={name} image={image} className="size-12 text-sm" />
            <span className="truncate text-[17px] font-semibold text-text">{name}</span>
          </div>
        )}

        <div className="h-px bg-border" />
        <nav className="py-1.5" aria-label="Profile actions">
          <MenuLink href="/bookmarks" icon={<BookmarkIcon />} onClick={onClose}>
            Saved Articles
          </MenuLink>
          <MenuLink href="/friends" icon={<UsersIcon />} onClick={onClose}>
            Friends
          </MenuLink>
          <MenuLink href="/write" icon={<PencilIcon />} onClick={onClose}>
            My Drafts
          </MenuLink>
          <MenuLink href="/monetization/apply" icon={<MonetizationIcon />} onClick={onClose}>
            Monetization
          </MenuLink>
        </nav>

        <div className="h-px bg-border" />
        <nav className="py-1.5" aria-label="Account and support actions">
          <MenuLink href="/help" icon={<HelpCircleIcon />} onClick={onClose}>
            Help &amp; Support
          </MenuLink>
          <MenuLink href="/help/request-feature" icon={<LightbulbIcon />} onClick={onClose}>
            Request a Feature
          </MenuLink>
          <MenuLink href="/help/report-problem" icon={<FlagIcon />} onClick={onClose}>
            Report a Problem
          </MenuLink>
          <MenuLink href="/settings" icon={<GearIcon />} onClick={onClose}>
            Settings
          </MenuLink>
          <MenuLink href="/about" icon={<InfoCircleIcon />} onClick={onClose}>
            About Bookween
          </MenuLink>
        </nav>

        <div className="h-px bg-border" />
        <button
          type="button"
          disabled={isSigningOut}
          onClick={onSignOut}
          className="flex h-14 w-full items-center gap-3 px-6 text-left text-[17px] font-medium text-error transition-colors hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOutIcon className="size-5" aria-hidden="true" />
          {isSigningOut ? "Logging out..." : "Log Out"}
        </button>
      </MobileBottomSheet>
    </div>
  );
}

function MenuLink({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex h-14 items-center gap-3 px-6 text-[17px] font-medium text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
    >
      <span className="flex size-5 shrink-0 items-center justify-center text-text-muted [&>svg]:size-5" aria-hidden="true">{icon}</span>
      <span className="flex-1">{children}</span>
      <ChevronRightIcon className="size-4 text-text-muted" aria-hidden="true" />
    </Link>
  );
}
