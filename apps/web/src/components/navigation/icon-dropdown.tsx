"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  announceNavPopoverOpen,
  isOtherNavPopoverEvent,
  type NavPopoverId,
  NAV_POPOVER_OPEN_EVENT,
} from "@/lib/nav-popovers";

export function IconDropdown({
  label,
  icon,
  panelTitle,
  popoverId,
  children,
}: {
  label: string;
  icon: ReactNode;
  panelTitle: string;
  popoverId: NavPopoverId;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);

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
      if (isOtherNavPopoverEvent(event, popoverId)) {
        setIsOpen(false);
      }
    }

    window.addEventListener(NAV_POPOVER_OPEN_EVENT, handleNavPopoverOpen);
    return () =>
      window.removeEventListener(NAV_POPOVER_OPEN_EVENT, handleNavPopoverOpen);
  }, [popoverId]);

  function toggleOpen() {
    if (!isOpen) {
      announceNavPopoverOpen(popoverId);
    }

    setIsOpen((current) => !current);
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        className="hidden size-11 items-center justify-center rounded-control text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent md:inline-flex"
        onClick={toggleOpen}
      >
        {icon}
      </button>

      {isOpen && (
        <>
          <button
            type="button"
            aria-label={`Close ${label.toLowerCase()}`}
            className="fixed inset-0 z-overlay cursor-default bg-transparent"
            onClick={() => setIsOpen(false)}
          />

          <section
            aria-label={label}
            className="absolute right-0 top-[calc(100%+10px)] z-[80] w-[320px] rounded-card border border-border bg-surface p-4 shadow-card"
          >
            <h2 className="text-sm font-semibold text-text">{panelTitle}</h2>
            <div className="mt-3">{children}</div>
          </section>
        </>
      )}
    </div>
  );
}
