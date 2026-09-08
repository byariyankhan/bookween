"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWriteGate } from "@/lib/use-write-gate";
import { useEffect, useState } from "react";
import { VerifyAuthorSheet } from "@/components/verification/verify-author-sheet";
import {
  EnvelopeIcon,
  HomeIcon,
  PencilIcon,
  PersonIcon,
  SearchIcon,
  UsersIcon,
} from "@/components/ui/icons";

// 12.01 Mobile Navigation Bar — Component (152:3). Home, Search, the
// outlined Write action, Messages and Following.
//
// One definition of the bottom bar for the whole app: a tab added here
// appears everywhere, and none of the screens draw their own. Write is the
// only item that is not a plain link — it asks `useWriteGate` whether this
// account may publish, and shows the verification sheet if not, so the
// gate cannot be skipped by the button that leads to it.
const defaultTabs = [
  { href: "/", label: "Home", icon: HomeIcon, write: false },
  { href: "/search", label: "Search", icon: SearchIcon, write: false },
  { href: "/write", label: "Write", icon: PencilIcon, write: true },
  { href: "/messages", label: "Messages", icon: EnvelopeIcon, write: false },
  { href: "/following", label: "Following", icon: UsersIcon, write: false },
] as const;

export function MobileBottomNav({ profileHref }: { profileHref?: string } = {}) {
  const pathname = usePathname();
  const [isHidden, setIsHidden] = useState(false);
  // The shared Write gate (also used by the desktop navbar's Write
  // button): verified writers go straight to /write, everyone else gets
  // the apply-for-verification sheet.
  const { openWrite, isVerifyOpen, closeVerify } = useWriteGate();
  const tabs = profileHref
    ? [
        ...defaultTabs.slice(0, 4),
        { href: profileHref, label: "Profile", icon: PersonIcon, write: false },
      ]
    : defaultTabs;

  useEffect(() => {
    let lastScrollY = window.scrollY;
    let accumulatedDelta = 0;
    let lastDirection = 0;
    let lastToggleAt = 0;

    function handleScroll() {
      const currentScrollY = window.scrollY;
      const scrollDelta = currentScrollY - lastScrollY;
      const direction = Math.sign(scrollDelta);

      if (currentScrollY <= 8) {
        setIsHidden(false);
        accumulatedDelta = 0;
      } else if (direction !== 0) {
        if (direction !== lastDirection) {
          accumulatedDelta = 0;
        }

        accumulatedDelta += Math.abs(scrollDelta);

        if (accumulatedDelta >= 28 && performance.now() - lastToggleAt >= 350) {
          setIsHidden((current) => {
            const next = direction > 0;
            return current === next ? current : next;
          });
          lastToggleAt = performance.now();
          accumulatedDelta = 0;
        }
      }

      lastDirection = direction;
      lastScrollY = currentScrollY;
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav aria-label="Mobile navigation" className={`fixed inset-x-0 bottom-0 z-[100] h-[84px] transform-gpu border-t border-border/70 bg-chrome shadow-[0_-1px_6px_rgb(0_0_0/0.35)] transition-transform duration-400 ease-out will-change-transform md:hidden ${isHidden ? "translate-y-full" : "translate-y-0"}`}>
      <div className="flex h-16 items-center justify-between px-3">
        {tabs.map(({ href, label, icon: Icon, write }) => {
          const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);
          const itemClassName = `flex h-full flex-1 flex-col items-center justify-center gap-1 px-0 py-2 text-[10px] transition-opacity active:opacity-70 ${
            write
              ? "font-semibold text-accent"
              : isActive
                ? "font-semibold text-text"
                : "text-text-muted"
          }`;

          if (write) {
            return (
              <button
                type="button"
                key={href}
                aria-label="Write"
                aria-haspopup="dialog"
                aria-expanded={isVerifyOpen}
                className={itemClassName}
                onClick={() => void openWrite()}
              >
                <span className="flex size-7 items-center justify-center rounded-xs border border-accent text-accent">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span>{label}</span>
              </button>
            );
          }

          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={isActive ? "page" : undefined}
              className={itemClassName}
            >
              <Icon className="size-[21px]" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
      <div className="h-5" aria-hidden="true" />
      {isVerifyOpen && <VerifyAuthorSheet onClose={closeVerify} />}
    </nav>
  );
}
