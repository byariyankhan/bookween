"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { VerifyAuthorSheet } from "@/components/profile/verify-author-sheet";
import { EnvelopeIcon, PencilIcon, PersonIcon, SearchIcon, UsersIcon } from "@/components/ui/icons";

function HomeGlyph() {
  return (
    <svg aria-hidden="true" className="size-[22px]" viewBox="0 0 19 20" fill="currentColor">
      <path d="M11 0.5C10.6 0.18 10.05 0 9.5 0C8.95 0 8.4 0.18 8 0.5L0.5 6.75C0.18 7.02 0 7.4 0 7.8V18C0 18.55 0.2 19.05 0.59 19.41C0.97 19.78 1.47 20 2 20H6.5C7.05 20 7.5 19.55 7.5 19V13.5C7.5 13.22 7.72 13 8 13H11C11.28 13 11.5 13.22 11.5 13.5V19C11.5 19.55 11.95 20 12.5 20H17C17.53 20 18.03 19.78 18.41 19.41C18.8 19.05 19 18.55 19 18V7.8C19 7.4 18.82 7.02 18.5 6.75Z" />
    </svg>
  );
}

const defaultTabs = [
  { href: "/", label: "Home", icon: HomeGlyph, write: false },
  { href: "/search", label: "Search", icon: SearchIcon, write: false },
  { href: "/write", label: "Write", icon: PencilIcon, write: true },
  { href: "/messages", label: "Messages", icon: EnvelopeIcon, write: false },
  { href: "/following", label: "Following", icon: UsersIcon, write: false },
] as const;

export function MobileBottomNav({ profileHref }: { profileHref?: string } = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const [isHidden, setIsHidden] = useState(false);
  const [isVerifyAuthorOpen, setIsVerifyAuthorOpen] = useState(false);
  const [isCheckingWriter, setIsCheckingWriter] = useState(false);

  // The Write tab used to ALWAYS open the verification gate sheet — which
  // meant an already-approved writer could never reach the editor from
  // mobile at all (real founder-reported bug). Checked on tap, not on
  // mount, so the nav (rendered on every page) costs nothing extra:
  // verified writers go straight to /write, everyone else gets the
  // apply-for-verification gate. Publishing stays independently gated
  // server-side either way.
  async function handleWriteTap() {
    if (isCheckingWriter) return;
    setIsCheckingWriter(true);
    try {
      const response = await fetch("/api/monetization/status");
      if (response.ok) {
        const status = (await response.json()) as { isWriter?: boolean };
        if (status.isWriter) {
          router.push("/write");
          return;
        }
      }
    } catch {
      // Network hiccup — fall through to the gate sheet rather than a
      // dead button.
    } finally {
      setIsCheckingWriter(false);
    }
    setIsVerifyAuthorOpen(true);
  }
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
                aria-expanded={isVerifyAuthorOpen}
                className={itemClassName}
                disabled={isCheckingWriter}
                onClick={() => void handleWriteTap()}
              >
                <span className="flex size-7 items-center justify-center rounded-[4px] border border-accent text-accent">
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
      {isVerifyAuthorOpen && <VerifyAuthorSheet onClose={() => setIsVerifyAuthorOpen(false)} />}
    </nav>
  );
}
