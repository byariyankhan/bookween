"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BellIcon, EnvelopeIcon, PencilIcon, SearchIcon } from "@/components/ui/icons";

function HomeGlyph() {
  return (
    <svg aria-hidden="true" className="size-[22px]" viewBox="0 0 19 20" fill="currentColor">
      <path d="M11 0.5C10.6 0.18 10.05 0 9.5 0C8.95 0 8.4 0.18 8 0.5L0.5 6.75C0.18 7.02 0 7.4 0 7.8V18C0 18.55 0.2 19.05 0.59 19.41C0.97 19.78 1.47 20 2 20H6.5C7.05 20 7.5 19.55 7.5 19V13.5C7.5 13.22 7.72 13 8 13H11C11.28 13 11.5 13.22 11.5 13.5V19C11.5 19.55 11.95 20 12.5 20H17C17.53 20 18.03 19.78 18.41 19.41C18.8 19.05 19 18.55 19 18V7.8C19 7.4 18.82 7.02 18.5 6.75Z" />
    </svg>
  );
}

const tabs = [
  { href: "/", label: "Home", icon: HomeGlyph, write: false },
  { href: "/search", label: "Search", icon: SearchIcon, write: false },
  { href: "/write", label: "", icon: PencilIcon, write: true },
  { href: "/messages", label: "Messages", icon: EnvelopeIcon, write: false },
  { href: "/notifications", label: "Notifications", icon: BellIcon, write: false },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname();
  const [isHidden, setIsHidden] = useState(false);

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
    <nav aria-label="Mobile navigation" className={`fixed inset-x-0 bottom-0 z-[100] h-[84px] transform-gpu bg-chrome shadow-[0_-1px_6px_rgb(0_0_0/0.4)] transition-transform duration-400 ease-out will-change-transform md:hidden ${isHidden ? "translate-y-full" : "translate-y-0"}`}>
      <div className="flex h-16 items-center justify-between px-3">
        {tabs.map(({ href, label, icon: Icon, write }) => {
          const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={write ? "Write" : label}
              aria-current={isActive && !write ? "page" : undefined}
              className={`flex h-full flex-1 flex-col items-center justify-center gap-1 px-0 py-2 text-[10px] transition-opacity active:opacity-70 ${write ? "py-1" : isActive ? "font-semibold text-text" : "text-text-muted"}`}
            >
              {write ? (
                <span className="flex size-11 items-center justify-center rounded-full bg-gradient-to-b from-accent to-[#0a8b6e] text-accent-contrast">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
              ) : (
                <Icon className="size-[21px]" aria-hidden="true" />
              )}
              {!write && <span>{label}</span>}
            </Link>
          );
        })}
      </div>
      <div className="h-5" aria-hidden="true" />
    </nav>
  );
}