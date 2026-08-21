"use client";

import { SearchIcon } from "@/components/ui/icons";

export function SearchBox({
  className = "",
  placeholder = "Search in bookween",
  value,
  onChange,
}: {
  className?: string;
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <div className={`relative ${className}`}>
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-muted" />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        className="h-[39px] w-[260px] rounded-control bg-surface pl-9 pr-4 text-sm text-text placeholder:text-text-muted outline-none transition-colors focus:ring-1 focus:ring-accent"
      />
    </div>
  );
}
