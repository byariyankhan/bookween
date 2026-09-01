"use client";

import { useState } from "react";
import { ChevronRightIcon } from "@/components/ui/icons";
import { LANGUAGES } from "@/lib/languages";
import { FIELD_LABEL, FIELD_ROW } from "./field-row";

// The full 16-language list from src/lib/languages.ts — the same ids
// reader profiles store (profile.languages), which is what makes the
// feed's hard language filter possible. The field stores the lowercase
// id; the button shows the human label. Older posts saved before the
// id-normalization migration (0045) may still hand this component a
// label like "English" — normalize it so republishing saves the id.
const labelToId = new Map<string, string>(
  LANGUAGES.map((language) => [language.label, language.id]),
);
const legacyLabelToId = new Map<string, string>([
  ["English", "english"],
  ["Bengali", "bengali"],
]);

export function normalizeLanguageValue(value: string | null): string | null {
  if (!value) return null;
  if (LANGUAGES.some((language) => language.id === value)) return value;
  return legacyLabelToId.get(value) ?? labelToId.get(value) ?? null;
}

export function LanguageField({
  language,
  onLanguageChange,
}: {
  language: string | null;
  onLanguageChange: (language: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedId = normalizeLanguageValue(language);
  const selectedLabel = LANGUAGES.find((option) => option.id === selectedId)?.label ?? null;

  return (
    <div className={FIELD_ROW}>
      <p className={FIELD_LABEL}>Language</p>
      {/* `block`, not `inline-block`: this field is the metadata grid's
          second column, so its menu right-aligns, and an inline-block
          wrapper hugs the BUTTON — whose width changes with the chosen
          language, which would move the menu on every pick. As a block it
          fills the grid cell, so the menu's right edge is the cell's. At
          wide the row is flex, where a block child sizes to content again
          and justify-between pins that same right edge. */}
      <div className="relative block">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-medium transition-colors ${
            selectedLabel ? "bg-accent/[0.12] text-accent" : "bg-white/[0.06] text-text-muted"
          }`}
        >
          {selectedLabel ?? "Select language"}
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
              className={"absolute right-0 top-[calc(100%+6px)] z-[80] max-h-64 w-56 overflow-y-auto rounded-card border border-border bg-popup p-1.5 shadow-card"}
            >
              {LANGUAGES.map((option) => (
                <li key={option.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedId === option.id}
                    onClick={() => {
                      onLanguageChange(option.id);
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center rounded-control px-3 py-2 text-left text-sm transition-colors hover:bg-surface-hover ${
                      selectedId === option.id ? "text-accent" : "text-text"
                    }`}
                  >
                    {option.label}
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
