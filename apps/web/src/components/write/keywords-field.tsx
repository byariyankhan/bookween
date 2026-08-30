"use client";

import { useState, type KeyboardEvent } from "react";

const MAX_KEYWORDS = 5;

export function KeywordsField({
  keywords,
  onKeywordsChange,
}: {
  keywords: string[];
  onKeywordsChange: (keywords: string[]) => void;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [keywordInput, setKeywordInput] = useState("");

  function addKeyword() {
    const value = keywordInput.trim();
    setKeywordInput("");
    setIsAdding(false);
    if (!value || keywords.includes(value) || keywords.length >= MAX_KEYWORDS) return;
    onKeywordsChange([...keywords, value]);
  }

  function handleKeywordKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      addKeyword();
    } else if (event.key === "Escape") {
      setIsAdding(false);
      setKeywordInput("");
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Keywords</p>
      <p className="mb-2 mt-1 text-xs text-text-muted">
        Optional — left empty, we read the article and fill these in on publish.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {keywords.map((keyword) => (
          <span
            key={keyword}
            className="inline-flex items-center gap-1.5 rounded-pill bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-text"
          >
            {keyword}
            <button
              type="button"
              aria-label={`Remove ${keyword}`}
              onClick={() => onKeywordsChange(keywords.filter((item) => item !== keyword))}
              className="text-text-muted transition-colors hover:text-error"
            >
              ×
            </button>
          </span>
        ))}
        {isAdding ? (
          <input
            autoFocus
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            onKeyDown={handleKeywordKeyDown}
            onBlur={addKeyword}
            placeholder="Keyword"
            className="h-8 w-24 rounded-pill bg-white/[0.04] px-3 text-xs text-text outline-none"
          />
        ) : (
          keywords.length < MAX_KEYWORDS && (
            <button
              type="button"
              aria-label="Add keyword"
              onClick={() => setIsAdding(true)}
              className="flex size-7 items-center justify-center rounded-full bg-white/[0.06] text-text-muted transition-colors hover:text-text"
            >
              +
            </button>
          )
        )}
      </div>
    </div>
  );
}
