"use client";

import { useState } from "react";
import { ChevronRightIcon } from "@/components/ui/icons";

// A fixed set, same pattern as CategoryField — just two options for now.
const LANGUAGE_OPTIONS = ["English", "Bengali"] as const;

export function LanguageField({
  language,
  onLanguageChange,
}: {
  language: string | null;
  onLanguageChange: (language: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">Language</p>
      <div className="relative inline-block">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-medium transition-colors ${
            language ? "bg-accent/[0.12] text-accent" : "bg-white/[0.06] text-text-muted"
          }`}
        >
          {language ?? "Select language"}
          <ChevronRightIcon aria-hidden="true" className="size-3 rotate-90" />
        </button>

        {isOpen && (
          <>
            <button
              type="button"
              aria-label="Close language menu"
              className="fixed inset-0 z-overlay cursor-default bg-transparent"
              onClick={() => setIsOpen(false)}
            />
            <ul
              role="listbox"
              className="absolute left-0 top-[calc(100%+6px)] z-[80] max-h-64 w-48 overflow-y-auto rounded-card border border-border bg-popup p-1.5 shadow-card"
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={language === option}
                    onClick={() => {
                      onLanguageChange(option);
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center rounded-control px-3 py-2 text-left text-sm transition-colors hover:bg-surface-hover ${
                      language === option ? "text-accent" : "text-text"
                    }`}
                  >
                    {option}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
