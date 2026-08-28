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
  XIcon,
} from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";

// Figma 04.01 Profile Menu / Account Popup (680:2).
//
// A panel anchored under the app header over a dimmed page, not the bottom
// sheet this used to be — that is what the redrawn frame shows, and it puts
// the rows nearer the avatar that opened them.
//
// No row descriptions (founder's call, 2026-08-28). They are gone from
// every row here, which is what the desktop dropdown has always been, so
// the two menus finally read as one menu at two widths. Rows stay 44px —
// the second line sat INSIDE that height rather than adding to it, and 44
// is the touch target, not decoration.
//
// The header keeps "View your profile", deliberately. It is the only line
// here that names an AFFORDANCE rather than describing a destination: a
// laptop learns the header is clickable from hover, and a phone has no
// hover to learn it from.
//
// It also carries a real close button (founder's report, 2026-08-28). The
// bottom sheet this replaced had a drag handle, which was the visible "you
// can dismiss this" mark; an anchored panel lost it, leaving tapping the
// dim as the only way out and nothing on screen saying so. A drag-down
// handle would be wrong here — this panel hangs from the top, so down is
// the direction it OPENS — so the affordance is an X instead.
//
// The header does not scroll. The list is long enough to scroll on a short
// phone, and a close button that scrolls out of reach is the bug being
// fixed, one screen further down.
//
// It hangs from the header and runs to the three other edges (founder's
// call, 2026-08-28): rounded and bordered along the TOP only, square and
// flush left, right and bottom. A floating card with a margin all the way
// round left the list short enough to clip Log out halfway on a phone,
// and the panel reads as a surface that dropped from the header rather
// than a box sitting on top of the page.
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
      {/* The dim is a tap target, not a second control: the panel now has
          a real Close button, so exposing this to assistive tech as a
          second "Close profile menu" would announce the same action
          twice and put a tab stop before the dialog's own content. */}
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <div
        role="dialog"
        aria-label="Your profile menu"
        className="absolute inset-x-0 bottom-0 top-[72px] flex flex-col rounded-t-xl border-t border-border bg-surface px-4 pt-4 shadow-[0_-10px_28px_rgb(0_0_0/0.35)]"
      >
        <div className="flex shrink-0 items-center gap-3">
          {profileCode ? (
            <Link
              href={`/id/${profileCode}`}
              onClick={onClose}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-card focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Identity name={name} image={image} />
            </Link>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Identity name={name} image={image} />
            </div>
          )}
          <button
            type="button"
            aria-label="Close profile menu"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border text-text-muted transition-colors hover:bg-surface-hover hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            <XIcon className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pb-[calc(12px+env(safe-area-inset-bottom))]">
        <Divider />
        <nav aria-label="Profile actions">
          <MenuLink
            href="/bookmarks"
            icon={<BookmarkIcon />}
            title="Saved Articles"
            onClick={onClose}
          />
          <MenuLink
            href="/friends"
            icon={<UsersIcon />}
            title="Friends"
            onClick={onClose}
          />
          <MenuLink
            href="/memberships"
            icon={<CrownIcon />}
            title="My Memberships"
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
                onClick={onClose}
              />
              <MenuLink
                href="/series"
                icon={<OpenBookIcon />}
                title="My Series"
                onClick={onClose}
              />
              <MenuLink
                href="/monetization"
                icon={<MonetizationIcon />}
                title="Earnings"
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
          onClick={onClose}
        />

        <Divider />
        <nav aria-label="Support actions">
          <MenuLink
            href="/help"
            icon={<HelpCircleIcon />}
            title="Help & Support"
            onClick={onClose}
          />
          <MenuLink
            href="/help/request-feature"
            icon={<LightbulbIcon />}
            title="Request a Feature"
            onClick={onClose}
          />
          <MenuLink
            href="/help/report-problem"
            icon={<FlagIcon />}
            title="Report a Problem"
            onClick={onClose}
          />
          <MenuLink
            href="/about"
            icon={<InfoCircleIcon />}
            title="About Bookween"
            onClick={onClose}
          />
        </nav>

        <Divider />
        <button
          type="button"
          disabled={isSigningOut}
          onClick={onSignOut}
          className="flex h-11 w-full items-center gap-3 rounded-control px-1 text-left transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="flex size-5 shrink-0 items-center justify-center text-error" aria-hidden="true">
            <LogOutIcon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-error">
              {isSigningOut ? "Logging out..." : "Log out"}
            </span>
          </span>
          <ChevronRightIcon className="size-4 shrink-0 text-error" aria-hidden="true" />
        </button>
        </div>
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
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  onClick: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex h-11 items-center gap-3 rounded-control px-1 transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
    >
      <span
        className="flex size-5 shrink-0 items-center justify-center text-text-muted [&>svg]:size-5"
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text">{title}</span>
      <ChevronRightIcon className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
    </Link>
  );
}
