"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { ChevronDownIcon, SearchIcon, XIcon } from "@/components/ui/icons";
import { searchOptions, type SearchableOption } from "@/lib/geo-search";

// A select you can type into. The native one renders 249 countries as a
// scrolling radio list on Android, which is what the founder saw: nobody
// scrolls to Bangladesh, and the United States has 62 regions under it.
//
// Search only ever filters the options handed to it — the committed
// country and region lists. It asks nothing of anywhere else.
export function SearchableSelect({
  id,
  label,
  placeholder,
  searchPlaceholder,
  options,
  value,
  onChange,
  disabled = false,
  error,
  helper,
}: {
  id: string;
  label: string;
  // Shown on the trigger when nothing is chosen.
  placeholder: string;
  searchPlaceholder: string;
  options: readonly SearchableOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
  helper?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find((option) => option.value === value) ?? null;

  const matches = useMemo(() => searchOptions(options, query), [options, query]);

  useEffect(() => {
    if (!isOpen) return;
    // Focused so typing starts filtering immediately. On a phone this also
    // raises the keyboard, which is the whole point of opening it.
    searchRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  function close() {
    setIsOpen(false);
    setQuery("");
  }

  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="flex w-full flex-col gap-2">
      <label htmlFor={id} className="text-sm font-bold text-text-secondary">
        {label}
      </label>

      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        // No aria-invalid: a button does not support it. The error is
        // announced through aria-describedby instead, which does.
        aria-describedby={errorId}
        onClick={() => setIsOpen(true)}
        className={`flex h-12 w-full items-center justify-between gap-3 rounded-[12px] border bg-input px-4 text-left text-sm outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          error ? "border-error" : "border-border"
        } ${selected ? "text-text" : "text-text-muted"}`}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronDownIcon className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
      </button>

      {helper ? <p className="text-xs leading-4 text-text-muted">{helper}</p> : null}
      {error ? (
        <p id={errorId} className="text-xs text-error">
          {error}
        </p>
      ) : null}

      {isOpen && (
        <div className="fixed inset-0 z-[240]">
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="absolute inset-0 bg-black/60"
          />
          <MobileBottomSheet
            ariaLabel={label}
            onClose={close}
            className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-[20px] border-t border-border bg-surface pt-9 md:inset-x-auto md:left-1/2 md:bottom-auto md:top-1/2 md:h-[560px] md:max-h-[85dvh] md:w-[420px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[20px] md:border"
          >
            <div className="flex items-center justify-between gap-3 px-5 pb-3">
              <h2 className="text-base font-bold text-text">{label}</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={close}
                className="flex size-8 items-center justify-center rounded-full text-text-muted hover:text-text"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="px-5 pb-3">
              <div className="flex h-11 items-center gap-2 rounded-[12px] border border-border bg-input px-3">
                <SearchIcon className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
                />
              </div>
            </div>

            <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-6">
              {matches.map((option) => {
                const isSelected = option.value === value;
                return (
                  <li key={option.value}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        onChange(option.value);
                        close();
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-3 py-3 text-left text-sm hover:bg-surface-hover ${
                        isSelected ? "text-accent" : "text-text"
                      }`}
                    >
                      <span className="truncate">{option.label}</span>
                      {isSelected && (
                        <span aria-hidden="true" className="shrink-0 text-accent">
                          ✓
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}

              {matches.length === 0 && (
                <li className="px-3 py-8 text-center text-sm text-text-muted">
                  Nothing matches “{query.trim()}”.
                </li>
              )}
            </ul>
          </MobileBottomSheet>
        </div>
      )}
    </div>
  );
}
