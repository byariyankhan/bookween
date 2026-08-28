"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookmarkIcon,
  ChevronRightIcon,
  FlagIcon,
  GearIcon,
  CrownIcon,
  HelpCircleIcon,
  InfoCircleIcon,
  LightbulbIcon,
  LogOutIcon,
  MonetizationIcon,
  OpenBookIcon,
  PencilIcon,
  PersonIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { WriterBadge } from "@/components/verification/writer-badge";
import { MobileProfilePopup } from "@/components/navigation/mobile-profile-popup";
import { UserAvatar } from "@/components/ui/user-avatar";
import { authClient } from "@/lib/auth-client";
import {
  announceNavPopoverOpen,
  isOtherNavPopoverEvent,
  NAV_POPOVER_OPEN_EVENT,
} from "@/lib/nav-popovers";
import { useMountedSession } from "@/lib/use-mounted-session";

export function ProfileMenu({ mobile = false }: { mobile?: boolean }) {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [isOpen, setIsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [profileCode, setProfileCode] = useState<string | null>(null);
  const [verifiedCategory, setVerifiedCategory] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;

    let cancelled = false;
    fetch("/api/user/profile-code")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { code: string | null; verifiedCategory?: string | null } | null) => {
        if (!cancelled && data) {
          setProfileCode(data.code);
          setVerifiedCategory(data.verifiedCategory ?? null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  useEffect(() => {
    function handleNavPopoverOpen(event: Event) {
      if (isOtherNavPopoverEvent(event, "profile")) {
        setIsOpen(false);
      }
    }

    window.addEventListener(NAV_POPOVER_OPEN_EVENT, handleNavPopoverOpen);
    return () =>
      window.removeEventListener(NAV_POPOVER_OPEN_EVENT, handleNavPopoverOpen);
  }, []);

  const avatarLinkClassName = `inline-flex ${mobile ? "size-8 border-[1.5px] border-accent bg-border" : "size-[42px] bg-accent/35"} items-center justify-center overflow-hidden rounded-full text-text transition-colors hover:bg-accent/45 focus-visible:ring-2 focus-visible:ring-accent`;

  if (isPending) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex ${mobile ? "size-8 border-[1.5px] border-accent bg-border" : "size-[42px] bg-accent/35"} items-center justify-center overflow-hidden rounded-full text-text`}
      >
        <PersonIcon className={mobile ? "size-4" : "size-6"} />
      </span>
    );
  }

  if (!session) {
    return (
      <Link href="/login" aria-label="Log in" className={avatarLinkClassName}>
        <PersonIcon className="size-6" aria-hidden="true" />
      </Link>
    );
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    await authClient.signOut();
    setIsOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Your account"
        aria-expanded={isOpen}
        className="rounded-full transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        onClick={() => {
          if (!isOpen) {
            announceNavPopoverOpen("profile");
          }

          setIsOpen((current) => !current);
        }}
      >
        <UserAvatar name={session.user.name} image={session.user.image} className={`${mobile ? "size-8 text-xs" : "size-[42px] text-sm"}`} />
      </button>

      {isOpen && (
        mobile ? (
          <MobileProfilePopup
            name={session.user.name}
            image={session.user.image}
            profileCode={profileCode}
            isWriter={verifiedCategory !== null}
            isSigningOut={isSigningOut}
            onClose={() => setIsOpen(false)}
            onSignOut={() => void handleSignOut()}
          />
        ) : (
          <>
          <button
            type="button"
            aria-label="Close account menu"
            className="fixed inset-0 z-overlay cursor-default bg-black/25 md:bg-transparent"
            onClick={() => setIsOpen(false)}
          />

          {/* Figma frame 269:1832 (desktop-profile-popup): 420px card,
              16px radius, 44px avatar + name + writer badge header,
              chevroned rows in the frame's groups. The Friends row stays
              (real feature, mobile-popup parity) even though the frame
              omits it — flagged deviation. */}
          <section
            aria-label="Account"
            className="animate-dropdown-in fixed left-4 right-4 top-nav z-[80] overflow-hidden rounded-[16px] border border-border bg-surface shadow-[0_18px_40px_-12px_rgba(0,0,0,0.4)] md:absolute md:left-auto md:right-0 md:top-[calc(100%+10px)] md:w-[360px]"
          >
            {profileCode ? (
              <Link
                href={`/id/${profileCode}`}
                onClick={() => setIsOpen(false)}
                aria-label="Your profile"
                className="flex items-center gap-3 p-4 transition-opacity hover:opacity-80"
              >
                <UserAvatar name={session.user.name} image={session.user.image} className="size-11 text-base" />
                <p className="flex min-w-0 items-center gap-2 truncate text-base font-bold text-text">
                  {session.user.name} <WriterBadge slug={verifiedCategory} className="size-4" />
                </p>
              </Link>
            ) : (
              <div className="flex items-center gap-3 p-4">
                <UserAvatar name={session.user.name} image={session.user.image} className="size-11 text-base" />
                <p className="flex min-w-0 items-center gap-2 truncate text-base font-bold text-text">
                  {session.user.name} <WriterBadge slug={verifiedCategory} className="size-4" />
                </p>
              </div>
            )}
            <div className="h-px bg-border" />
            <nav>
              <DropdownLink href="/bookmarks" icon={<BookmarkIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                Saved Articles
              </DropdownLink>
              <DropdownLink href="/friends" icon={<UsersIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                Friends
              </DropdownLink>
              {/* /memberships was linked from exactly ONE place in the app —
                  the mobile popup — so a laptop could not reach 08.01 at all.
                  An unreachable page is a defect, not a design choice (the
                  same call the home sidebar forced for /following), so it is
                  here even though 269:1832 omits it, alongside the Friends
                  row it also omits. */}
              <DropdownLink href="/memberships" icon={<CrownIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                My Memberships
              </DropdownLink>
              {/* Writer-only, the same rule the mobile popup already
                  follows (04.01 names these rows "Writer-only"): a reader
                  has no drafts, no series and no earnings, so these three
                  lead to screens that can only be empty for them. */}
              {verifiedCategory !== null && (
                <>
                  <DropdownLink href="/drafts" icon={<PencilIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                    My Drafts
                  </DropdownLink>
                  <DropdownLink href="/series" icon={<OpenBookIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                    My Series
                  </DropdownLink>
                  <DropdownLink href="/monetization" icon={<MonetizationIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                    Earnings
                  </DropdownLink>
                </>
              )}
            </nav>
            <div className="h-px bg-border" />
            <nav>
              <DropdownLink href="/help" icon={<HelpCircleIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                Help & Support
              </DropdownLink>
              <DropdownLink href="/help/request-feature" icon={<LightbulbIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                Request a Feature
              </DropdownLink>
              <DropdownLink href="/help/report-problem" icon={<FlagIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                Report a Problem
              </DropdownLink>
            </nav>
            <div className="h-px bg-border" />
            <nav>
              <DropdownLink href="/settings" icon={<GearIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                Settings
              </DropdownLink>
              <DropdownLink href="/about" icon={<InfoCircleIcon className="size-[18px] text-text-muted" aria-hidden="true" />} onNavigate={() => setIsOpen(false)}>
                About Bookween
              </DropdownLink>
            </nav>
            <div className="h-px bg-border" />
            <button
              type="button"
              disabled={isSigningOut}
              onClick={handleSignOut}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-semibold text-error transition-colors hover:bg-error/[0.08] disabled:opacity-60"
            >
              <span className="flex items-center gap-3">
                <LogOutIcon className="size-[18px]" aria-hidden="true" />
                {isSigningOut ? "Signing out…" : "Log Out"}
              </span>
              <ChevronRightIcon className="size-[18px]" aria-hidden="true" />
            </button>
          </section>
          </>
        )
      )}
    </div>
  );
}

function DropdownLink({
  href,
  icon,
  onNavigate,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  onNavigate: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="flex w-full items-center justify-between px-4 py-3.5 text-sm font-semibold text-text transition-colors hover:bg-white/[0.04]"
    >
      <span className="flex items-center gap-3">
        {icon}
        {children}
      </span>
      <ChevronRightIcon className="size-[18px] text-text-muted" aria-hidden="true" />
    </Link>
  );
}
