"use client";

import Link from "next/link";
import { useEffect } from "react";
import {
  BookmarkIcon,
  ChevronRightIcon,
  CrownIcon,
  FlagIcon,
  GearIcon,
  HelpCircleIcon,
  InfoCircleIcon,
  LightbulbIcon,
  LogOutIcon,
  MonetizationIcon,
  OpenBookIcon,
  PencilIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";

// Figma 04.01 Profile Menu / Account Popup (680:2).
//
// A panel anchored under the app header over a dimmed page, not the bottom
// sheet this used to be — that is what the redrawn frame shows, and it puts
// the rows nearer the avatar that opened them.
//
// Every row carries a subtitle now. The frame's reason shows in the two it
// added: "My Memberships / Writers you support" is not guessable from the
// title alone, and "Earnings" needed "Rewards, memberships and payouts" to
// stop reading as a number rather than a section.
//
// WRITER TOOLS is writer-only, per the frame's own layer names ("Menu Item
// / My Drafts / Writer-only"). A reader has no drafts and no earnings, and
// showing the rows anyway sent them to a page that could only tell them so.
export function MobileProfilePopup({
  name,
  image,
  profileCode,
  isWriter,
  isSigningOut,
  onClose,
  onSignOut,
}: {
  name: string;
  image?: string | null;
  profileCode: string | null;
  isWriter: boolean;
  isSigningOut: boolean;
  onClose: () => void;
  onSignOut: () => void;
}) {
  // Escape closes it, same as tapping the dim. The bottom sheet this
  // replaced got that from MobileBottomSheet; an anchored panel has to say
  // so itself.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[220] md:hidden">
      <button
        type="button"
        aria-label="Close profile menu"
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <div
        role="dialog"
        aria-label="Your profile menu"
        className="absolute inset-x-4 top-[72px] max-h-[calc(100dvh-88px)] overflow-y-auto rounded-[22px] border border-border bg-surface p-4 shadow-[0_10px_28px_rgb(0_0_0/0.35)]"
      >
        {profileCode ? (
          <Link
            href={`/id/${profileCode}`}
            onClick={onClose}
            className="flex items-center gap-3 rounded-[14px] focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Identity name={name} image={image} />
          </Link>
        ) : (
          <div className="flex items-center gap-3">
            <Identity name={name} image={image} />
          </div>
        )}

        <Divider />
        <nav aria-label="Profile actions">
          <MenuLink
            href="/bookmarks"
            icon={<BookmarkIcon />}
            title="Saved Articles"
            subtitle="Your reading list"
            onClick={onClose}
          />
          <MenuLink
            href="/friends"
            icon={<UsersIcon />}
            title="Friends"
            subtitle="Connections and requests"
            onClick={onClose}
          />
          <MenuLink
            href="/memberships"
            icon={<CrownIcon />}
            title="My Memberships"
            subtitle="Writers you support"
            onClick={onClose}
          />
        </nav>

        {isWriter && (
          <>
            <Divider />
            <p className="px-1 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-text-faint">
              Writer tools
            </p>
            <nav aria-label="Writer tools">
              <MenuLink
                href="/drafts"
                icon={<PencilIcon />}
                title="My Drafts"
                subtitle="Unpublished articles"
                onClick={onClose}
              />
              <MenuLink
                href="/series"
                icon={<OpenBookIcon />}
                title="My Series"
                subtitle="Reading collections you've built"
                onClick={onClose}
              />
              <MenuLink
                href="/monetization"
                icon={<MonetizationIcon />}
                title="Earnings"
                subtitle="Rewards, memberships and payouts"
                onClick={onClose}
              />
            </nav>
          </>
        )}

        <Divider />
        <MenuLink
          href="/settings"
          icon={<GearIcon />}
          title="Settings"
          subtitle="Account, privacy and preferences"
          onClick={onClose}
        />

        <Divider />
        <nav aria-label="Support actions">
          <MenuLink
            href="/help"
            icon={<HelpCircleIcon />}
            title="Help & Support"
            subtitle="Get help or contact support"
            onClick={onClose}
          />
          <MenuLink
            href="/help/request-feature"
            icon={<LightbulbIcon />}
            title="Request a Feature"
            subtitle="Suggest an improvement"
            onClick={onClose}
          />
          <MenuLink
            href="/help/report-problem"
            icon={<FlagIcon />}
            title="Report a Problem"
            subtitle="Tell us what went wrong"
            onClick={onClose}
          />
          <MenuLink
            href="/about"
            icon={<InfoCircleIcon />}
            title="About Bookween"
            subtitle="Learn about Bookween"
            onClick={onClose}
          />
        </nav>

        <Divider />
        <button
          type="button"
          disabled={isSigningOut}
          onClick={onSignOut}
          className="flex h-11 w-full items-center gap-3 rounded-[10px] px-1 text-left transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="flex size-5 shrink-0 items-center justify-center text-error" aria-hidden="true">
            <LogOutIcon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-error">
              {isSigningOut ? "Logging out..." : "Log out"}
            </span>
            <span className="block truncate text-[10px] leading-[13px] text-text-muted">
              Sign out of Bookween
            </span>
          </span>
          <ChevronRightIcon className="size-4 shrink-0 text-error" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Identity({ name, image }: { name: string; image?: string | null }) {
  return (
    <>
      <UserAvatar name={name} image={image} className="size-[52px] text-base" />
      <span className="min-w-0">
        <span className="block truncate text-[17px] font-semibold text-text">{name}</span>
        <span className="block truncate text-xs text-text-muted">View your profile</span>
      </span>
    </>
  );
}

function Divider() {
  return <span className="my-1.5 block h-px w-full bg-border" aria-hidden="true" />;
}

function MenuLink({
  href,
  icon,
  title,
  subtitle,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex h-11 items-center gap-3 rounded-[10px] px-1 transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
    >
      <span
        className="flex size-5 shrink-0 items-center justify-center text-text-muted [&>svg]:size-5"
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold leading-[17px] text-text">{title}</span>
        <span className="block truncate text-[10px] leading-[13px] text-text-muted">{subtitle}</span>
      </span>
      <ChevronRightIcon className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
    </Link>
  );
}
