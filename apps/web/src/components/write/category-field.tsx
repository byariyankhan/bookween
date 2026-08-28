"use client";

import { useState } from "react";
import { ChevronRightIcon } from "@/components/ui/icons";
import { LEGACY_CATEGORY_TO_PRIMARY } from "@/lib/taxonomy";
import { useTaxonomy } from "@/lib/use-taxonomy";
import { FIELD_LABEL, FIELD_MENU_ALIGN, FIELD_ROW } from "./field-row";

// The article's one PRIMARY CATEGORY — a broad slug from the canonical
// taxonomy, now founder-editable in the DB (/admin/categories) and read
// live via useTaxonomy(). The value handed around is the SLUG; the label
// is display-only. Older drafts may hand this component a display label
// ("Technology") — normalized on read. A slug the picker no longer offers
// (e.g. one the founder just deactivated) still shows as selected via its
// raw slug, and the server decides what publish accepts.
export function normalizeCategoryValue(value: string | null): string | null {
  if (!value) return null;
  if (/^[a-z0-9-]+$/.test(value)) return value;
  return LEGACY_CATEGORY_TO_PRIMARY[value] ?? null;
}

export function CategoryField({
  category,
  onCategoryChange,
}: {
  category: string | null;
  onCategoryChange: (category: string) => void;
}) {
  const { categories } = useTaxonomy();
  const [isOpen, setIsOpen] = useState(false);
  const selectedSlug = normalizeCategoryValue(category);
  const selectedLabel = selectedSlug
    ? (categories.find((option) => option.slug === selectedSlug)?.label ?? selectedSlug)
    : null;

  return (
    <div className={FIELD_ROW}>
      <p className={FIELD_LABEL}>Category</p>
      <div className="relative inline-block">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-medium transition-colors ${
            selectedLabel ? "bg-accent/[0.12] text-accent" : "bg-white/[0.06] text-text-muted"
          }`}
        >
          {selectedLabel ?? "Select category"}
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
              className={`absolute left-0 top-[calc(100%+6px)] z-[80] max-h-64 w-48 overflow-y-auto rounded-card border border-border bg-popup p-1.5 shadow-card ${FIELD_MENU_ALIGN}`}
            >
              {categories.map((option) => (
                <li key={option.slug}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedSlug === option.slug}
                    onClick={() => {
                      onCategoryChange(option.slug);
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center rounded-control px-3 py-2 text-left text-sm transition-colors hover:bg-surface-hover ${
                      selectedSlug === option.slug ? "text-accent" : "text-text"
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
