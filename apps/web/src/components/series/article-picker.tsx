"use client";

import type { SeriesArticle } from "@/server/series";

// The one article chooser both 06.16 ("Initial articles → Choose
// articles") and 06.18 ("Add articles") need. Checkbox rows over the
// writer's own posts, drafts included — a series is a reading order the
// writer is building, and half of it is usually still unpublished.
export function ArticlePicker({
  articles,
  selectedIds,
  onToggle,
  emptyMessage,
}: {
  articles: SeriesArticle[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  emptyMessage: string;
}) {
  if (articles.length === 0) {
    return <p className="py-2 text-[13px] leading-5 text-text-muted">{emptyMessage}</p>;
  }

  return (
    <ul className="max-h-72 overflow-y-auto">
      {articles.map((article) => {
        const isSelected = selectedIds.includes(article.id);
        return (
          <li key={article.id}>
            <label className="flex min-h-[38px] cursor-pointer items-center gap-3 py-1">
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggle(article.id)}
                className="size-4 shrink-0 accent-[var(--color-accent)]"
              />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-text">
                {article.title}
              </span>
              <span className="shrink-0 text-xs text-text-muted">
                {article.isPublished ? "Published" : "Draft"}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
