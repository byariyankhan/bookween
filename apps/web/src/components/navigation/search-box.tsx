"use client";

import { useState } from "react";
import { SearchIcon } from "@/components/ui/icons";

// The shared navbar search box. Left uncontrolled (internal state) unless
// the page takes it over with value/onChange (e.g. /bookmarks' live
// filter). Pressing Enter submits: pages that filter live pass onChange
// and no onSubmit; the default navbar passes onSubmit to open /search.
export function SearchBox({
  className = "",
  placeholder = "Search in bookween",
  value,
  onChange,
  onSubmit,
}: {
  className?: string;
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
}) {
  const [internalValue, setInternalValue] = useState("");
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;

  return (
    <form
      role="search"
      className={`relative ${className}`}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.(currentValue.trim());
      }}
    >
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-muted" />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={currentValue}
        onChange={(event) => {
          if (!isControlled) setInternalValue(event.target.value);
          onChange?.(event.target.value);
        }}
        className="h-[39px] w-[260px] rounded-control bg-surface pl-9 pr-4 text-sm text-text placeholder:text-text-muted outline-none transition-colors focus:ring-1 focus:ring-accent"
      />
    </form>
  );
}
