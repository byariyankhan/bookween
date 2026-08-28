"use client";

import { useState } from "react";
import { ChevronRightIcon } from "@/components/ui/icons";
import { FIELD_LABEL, FIELD_MENU_ALIGN, FIELD_ROW } from "./field-row";

export type ArticleVisibility = "public" | "members";

const OPTIONS: { value: ArticleVisibility; label: string; detail: string }[] = [
  { value: "public", label: "Public", detail: "Anyone can read it." },
  { value: "members", label: "Members only", detail: "Only your paying members can read it." },
];

// 269:1066's Visibility row. It is a real chooser here — the founder's
// report was that the row navigated away instead of letting him pick.
//
// It is NOT a second source of truth: the value is written through the same
// draft endpoint the Publish Settings screen writes, and that screen reads
// it back from the server, so the two always agree. The publish endpoint
// re-checks that the writer's membership is actually open before a
// member-only article goes live, whichever screen set it.
export function VisibilityField({
  visibility,
  canPublishMembersOnly,
  onVisibilityChange,
}: {
  visibility: ArticleVisibility;
  canPublishMembersOnly: boolean;
  onVisibilityChange: (visibility: ArticleVisibility) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selected = OPTIONS.find((option) => option.value === visibility) ?? OPTIONS[0];

  return (
    <div className={FIELD_ROW}>
      <p className={FIELD_LABEL}>Visibility</p>
      <div className="relative inline-block">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="inline-flex items-center gap-1.5 rounded-pill bg-accent/[0.12] px-3 py-1.5 text-xs font-medium text-accent transition-colors"
        >
          {selected.label}
          <ChevronRightIcon aria-hidden="true" className="size-3 rotate-90" />
        </button>

        {isOpen && (
          <>
            <button
              type="button"
              aria-label="Close visibility menu"
              className="fixed inset-0 z-overlay cursor-default bg-transparent"
              onClick={() => setIsOpen(false)}
            />
            <ul
              role="listbox"
              className={`absolute left-0 top-[calc(100%+6px)] z-[80] w-64 overflow-hidden rounded-card border border-border bg-popup p-1.5 shadow-card ${FIELD_MENU_ALIGN}`}
            >
              {OPTIONS.map((option) => {
                const isDisabled = option.value === "members" && !canPublishMembersOnly;
                return (
                  <li key={option.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={visibility === option.value}
                      disabled={isDisabled}
                      onClick={() => {
                        onVisibilityChange(option.value);
                        setIsOpen(false);
                      }}
                      className={`flex w-full flex-col items-start gap-0.5 rounded-control px-3 py-2 text-left transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent ${
                        visibility === option.value ? "text-accent" : "text-text"
                      }`}
                    >
                      <span className="text-sm">{option.label}</span>
                      <span className="text-[11px] leading-4 text-text-muted">
                        {isDisabled
                          ? "Set a monthly membership price on your profile first."
                          : option.detail}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
