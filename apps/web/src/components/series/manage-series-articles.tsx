"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArticlePicker } from "@/components/series/article-picker";
import {
  SERIES_CARD,
  SERIES_PRIMARY,
  SERIES_ROW_LABEL,
  SERIES_SECONDARY,
} from "@/components/series/series-shell";
import { ChevronDownIcon, XIcon } from "@/components/ui/icons";
import type { SeriesArticle } from "@/server/series";

// 06.18 Manage Series Articles. The frame says "Drag or use controls to
// change reading order" and draws a ≡ grip.
//
// The controls are what shipped: up/down buttons, not drag. A drag
// handle is one gesture that has to work with a mouse, a finger and a
// keyboard, and the third one is the whole reason this list exists — a
// writer setting a reading order needs to be able to do it without a
// pointer at all. Up/down is that, today, and drag can be added on top of
// it later without taking it away.
export function ManageSeriesArticles({
  seriesId,
  initialArticles,
  addable,
}: {
  seriesId: string;
  initialArticles: SeriesArticle[];
  addable: SeriesArticle[];
}) {
  const router = useRouter();
  const [articles, setArticles] = useState(initialArticles);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const inSeries = new Set(articles.map((article) => article.id));
  const notYetAdded = addable.filter((article) => !inSeries.has(article.id));

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= articles.length) return;
    setArticles((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setSaved(false);
  }

  function remove(id: string) {
    setArticles((current) => current.filter((article) => article.id !== id));
    setSaved(false);
  }

  function add(id: string) {
    const article = addable.find((entry) => entry.id === id);
    if (!article) return;
    setArticles((current) =>
      current.some((entry) => entry.id === id) ? current : [...current, article],
    );
    setSaved(false);
  }

  async function saveOrder() {
    setIsSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/series/${seriesId}/articles`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postIds: articles.map((article) => article.id) }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Couldn't save the order — try again.");
      }
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't save the order — try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <div className={SERIES_CARD}>
        {articles.length === 0 ? (
          <p className="py-2 text-[13px] leading-5 text-text-muted">
            Nothing in this series yet.
          </p>
        ) : (
          <ul>
            {articles.map((article, index) => (
              <li key={article.id} className="flex min-h-[38px] items-center gap-2 py-1">
                <span className={`${SERIES_ROW_LABEL} min-w-0 flex-1 truncate`}>
                  {String(index + 1).padStart(2, "0")}
                  <span className="px-1 text-text-muted">·</span>
                  {article.title}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Move ${article.title} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    className="flex size-7 items-center justify-center rounded text-text-muted transition-colors hover:text-text disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <ChevronDownIcon className="size-4 rotate-180" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${article.title} down`}
                    disabled={index === articles.length - 1}
                    onClick={() => move(index, 1)}
                    className="flex size-7 items-center justify-center rounded text-text-muted transition-colors hover:text-text disabled:opacity-30 focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <ChevronDownIcon className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${article.title} from this series`}
                    onClick={() => remove(article.id)}
                    className="flex size-7 items-center justify-center rounded text-text-muted transition-colors hover:text-error focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <XIcon className="size-4" aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="pt-1 text-[11px] leading-4 text-text-muted">
          Removing an article from a series does not delete the article.
        </p>
      </div>

      <button
        type="button"
        onClick={() => setIsPickerOpen((open) => !open)}
        className={SERIES_SECONDARY}
      >
        Add articles
      </button>
      {isPickerOpen && (
        <div className={SERIES_CARD}>
          <ArticlePicker
            articles={notYetAdded}
            selectedIds={[]}
            onToggle={add}
            emptyMessage="Nothing left to add — every other article of yours is already in a series."
          />
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      )}
      {saved && !error && <p className="text-xs text-accent">Order saved.</p>}

      <button
        type="button"
        onClick={() => void saveOrder()}
        disabled={isSaving}
        className={SERIES_PRIMARY}
      >
        {isSaving ? "Saving..." : "Save order"}
      </button>
    </>
  );
}
