"use client";

import { useState } from "react";
import { ChevronRightIcon } from "@/components/ui/icons";
import { FIELD_LABEL, FIELD_MENU_ALIGN, FIELD_ROW } from "./field-row";

export type SeriesPickerOption = { id: string; title: string };

// Optional playlist-style series for the article — pick one of the
// writer's existing series or create a new one inline (the founder's
// "সিরিজ চুজ অর পুরাতন সিরিজ চয়েজ, অপশনাল"). Same pill/listbox pattern
// as CategoryField. Creating goes through POST /api/series immediately so
// the draft's autosave can carry a real id.
export function SeriesField({
  seriesId,
  options,
  onChange,
  onOptionsChange,
}: {
  seriesId: string | null;
  options: SeriesPickerOption[];
  onChange: (seriesId: string | null) => void;
  onOptionsChange: (options: SeriesPickerOption[]) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = options.find((option) => option.id === seriesId) ?? null;

  async function createSeries() {
    const title = newTitle.trim();
    if (!title || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/series", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        series?: SeriesPickerOption;
        error?: string;
      };
      if (response.ok && data.series) {
        onOptionsChange([data.series, ...options]);
        onChange(data.series.id);
        setNewTitle("");
        setIsCreating(false);
        setIsOpen(false);
      } else {
        setError(data.error ?? "Couldn't create the series — try again.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className={FIELD_ROW}>
      <p className={FIELD_LABEL}>
        Series <span className="font-normal normal-case tracking-normal">(optional)</span>
      </p>
      <div className="relative inline-block">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-xs font-medium transition-colors ${
            selected ? "bg-accent/[0.12] text-accent" : "bg-white/[0.06] text-text-muted"
          }`}
        >
          {selected?.title ?? "No series"}
          <ChevronRightIcon aria-hidden="true" className="size-3 rotate-90" />
        </button>

        {isOpen && (
          <ul
            role="listbox"
            aria-label="Series"
            className={`absolute left-0 top-full z-20 mt-1.5 max-h-64 w-64 overflow-y-auto rounded-card border border-border bg-surface py-1 shadow-[0_12px_32px_rgb(0_0_0/0.4)] ${FIELD_MENU_ALIGN}`}
          >
            <li>
              <button
                type="button"
                role="option"
                aria-selected={seriesId === null}
                onClick={() => {
                  onChange(null);
                  setIsOpen(false);
                }}
                className={`block w-full px-3 py-2 text-left text-xs transition-colors hover:bg-white/[0.06] ${
                  seriesId === null ? "font-semibold text-accent" : "text-text"
                }`}
              >
                No series
              </button>
            </li>
            {options.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={option.id === seriesId}
                  onClick={() => {
                    onChange(option.id);
                    setIsOpen(false);
                  }}
                  className={`block w-full truncate px-3 py-2 text-left text-xs transition-colors hover:bg-white/[0.06] ${
                    option.id === seriesId ? "font-semibold text-accent" : "text-text"
                  }`}
                >
                  {option.title}
                </button>
              </li>
            ))}
            <li className="border-t border-border">
              {isCreating ? (
                <div className="px-3 py-2">
                  <input
                    type="text"
                    autoFocus
                    value={newTitle}
                    maxLength={100}
                    onChange={(event) => setNewTitle(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void createSeries();
                      }
                    }}
                    placeholder="Series name"
                    className="h-9 w-full rounded-control border border-border bg-message-input px-2.5 text-xs text-text placeholder:text-text-muted outline-none focus:border-accent"
                  />
                  {error && <p className="mt-1.5 text-[11px] text-error">{error}</p>}
                  <button
                    type="button"
                    onClick={() => void createSeries()}
                    disabled={isSaving || !newTitle.trim()}
                    className="mt-2 w-full rounded-pill bg-accent px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSaving ? "Creating..." : "Create series"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsCreating(true)}
                  className="block w-full px-3 py-2 text-left text-xs font-semibold text-accent transition-colors hover:bg-white/[0.06]"
                >
                  + New series
                </button>
              )}
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
