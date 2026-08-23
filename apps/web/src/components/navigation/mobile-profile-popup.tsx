"use client";

import Link from "next/link";
import {
  BookmarkIcon,
  ChevronRightIcon,
  GearIcon,
  HelpCircleIcon,
  LogOutIcon,
  MonetizationIcon,
  PencilIcon,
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
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Your profile menu"
        className="animate-[fade-in-up_200ms_ease-out_both] absolute inset-x-0 bottom-0 min-h-[419px] overflow-hidden rounded-t-[20px] bg-surface shadow-[0_-12px_32px_rgb(0_0_0/0.35)]"
      >
        <div className="mx-auto mt-4 h-1 w-10 rounded-pill bg-[#4D5966]" aria-hidden="true" />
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
          <MenuLink href="/bookmarks" icon={<BookmarkIcon className="size-[18px]" />} onClick={onClose}>
            Saved Articles
          </MenuLink>
          <MenuLink href="/write" icon={<PencilIcon className="size-[17px]" />} onClick={onClose}>
            My Drafts
          </MenuLink>
          <MenuLink href="/monetization/apply" icon={<MonetizationIcon className="size-[18px]" />} onClick={onClose}>
            Monetization
          </MenuLink>
        </nav>

        <div className="h-px bg-border" />
        <nav className="py-1.5" aria-label="Account actions">
          <MenuLink href="/settings" icon={<GearIcon className="size-[18px]" />} onClick={onClose}>
            Settings
          </MenuLink>
          <MenuLink href="/help" icon={<HelpCircleIcon className="size-[18px]" />} onClick={onClose}>
            Help &amp; Support
          </MenuLink>
        </nav>

        <div className="h-px bg-border" />
        <button
          type="button"
          disabled={isSigningOut}
          onClick={onSignOut}
          className="flex h-16 w-full items-center gap-3 px-6 text-left text-sm font-medium text-error transition-colors hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOutIcon className="size-[18px]" aria-hidden="true" />
          {isSigningOut ? "Logging out..." : "Log Out"}
        </button>
      </section>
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
      className="flex h-11 items-center gap-3 px-6 text-sm font-medium text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
    >
      <span className="text-text-muted" aria-hidden="true">{icon}</span>
      <span className="flex-1">{children}</span>
      <ChevronRightIcon className="size-4 text-text-muted" aria-hidden="true" />
    </Link>
  );
}
