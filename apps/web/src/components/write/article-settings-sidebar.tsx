"use client";

import { useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";

const MAX_KEYWORDS = 5;

export function ArticleSettingsSidebar({
  coverImageUrl,
  onCoverImageChange,
  keywords,
  onKeywordsChange,
}: {
  coverImageUrl: string | null;
  onCoverImageChange: (url: string | null) => void;
  keywords: string[];
  onKeywordsChange: (keywords: string[]) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [keywordInput, setKeywordInput] = useState("");

  async function handleCoverChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/upload/image", { method: "POST", body: formData });
      const body = (await response.json()) as { url?: string };
      if (response.ok && body.url) {
        onCoverImageChange(body.url);
      }
    } finally {
      setIsUploading(false);
    }
  }

  function addKeyword() {
    const value = keywordInput.trim();
    setKeywordInput("");
    if (!value || keywords.includes(value) || keywords.length >= MAX_KEYWORDS) return;
    onKeywordsChange([...keywords, value]);
  }

  function handleKeywordKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addKeyword();
    }
  }

  return (
    <aside className="sticky top-[136px] w-[280px] shrink-0 self-start p-5">
      <h2 className="text-sm font-semibold text-text">Article Settings</h2>
      <div className="mb-4 mt-3 h-px bg-[#1E2837]" />

      <div className="mb-5">
        <p className="mb-2 text-xs font-medium text-text-muted">Cover Image</p>
        {coverImageUrl ? (
          <div className="relative h-[135px] w-[240px] overflow-hidden rounded-control">
            {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL */}
            <img src={coverImageUrl} alt="" className="size-full object-cover" />
            <button
              type="button"
              aria-label="Remove cover image"
              onClick={() => onCoverImageChange(null)}
              className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-black/60 text-sm text-text hover:bg-black/80"
            >
              ×
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex h-[135px] w-[240px] flex-col items-center justify-center gap-1.5 rounded-control border border-dashed border-[#1E2837] bg-message-input text-text-muted transition-colors hover:border-accent disabled:opacity-60"
          >
            <span aria-hidden="true">⬆</span>
            <span className="text-[11px]">{isUploading ? "Uploading…" : "Upload cover image"}</span>
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={handleCoverChange}
        />
      </div>

      <div>
        <p className="mb-2 text-xs font-medium text-text-muted">Keywords</p>
        <input
          value={keywordInput}
          onChange={(event) => setKeywordInput(event.target.value)}
          onKeyDown={handleKeywordKeyDown}
          disabled={keywords.length >= MAX_KEYWORDS}
          placeholder="Add keywords..."
          className="h-9 w-[240px] rounded-[6px] border border-[#1E2837] bg-message-input px-3 text-xs text-text outline-none placeholder:text-[#505a64] focus:border-accent disabled:opacity-60"
        />
        <div className="mt-2 flex w-[240px] flex-wrap gap-1.5">
          {keywords.map((keyword) => (
            <span
              key={keyword}
              className="inline-flex items-center gap-1.5 rounded-pill border border-[#1E2837] bg-message-input px-2 py-1 text-[11px] font-medium text-accent"
            >
              {keyword}
              <button
                type="button"
                aria-label={`Remove ${keyword}`}
                onClick={() => onKeywordsChange(keywords.filter((item) => item !== keyword))}
                className="text-text-muted transition-colors hover:text-[#DC3C3C]"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
}
