"use client";

import { useState } from "react";
import { ChevronRightIcon } from "@/components/ui/icons";

// A fixed set the writer picks from — category is not free text, unlike
// Keywords.
const CATEGORY_OPTIONS = [
  "Literature",
  "Technology",
  "Personal",
  "Philosophy",
  "Culture",
  "Science",
  "Business",
  "Health",
  "Travel",
  "Politics",
] as const;

export function CategoryField({
  category,
  onCategoryChange,
}: {
  category: string | null;
  onCategoryChange: (category: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">Category</p>
      <div className="relative inline-block">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-medium transition-colors ${
            category ? "bg-accent/[0.12] text-accent" : "bg-white/[0.06] text-text-muted"
          }`}
        >
          {category ?? "Select category"}
          <ChevronRightIcon aria-hidden="true" className="size-3 rotate-90" />
        </button>

        {isOpen && (
          <>
            <button
              type="button"
              aria-label="Close category menu"
              className="fixed inset-0 z-overlay cursor-default bg-transparent"
              onClick={() => setIsOpen(false)}
            />
            <ul
              role="listbox"
              className="absolute left-0 top-[calc(100%+6px)] z-[80] max-h-64 w-48 overflow-y-auto rounded-card border border-border bg-popup p-1.5 shadow-card"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={category === option}
                    onClick={() => {
                      onCategoryChange(option);
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center rounded-control px-3 py-2 text-left text-sm transition-colors hover:bg-surface-hover ${
                      category === option ? "text-accent" : "text-text"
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
