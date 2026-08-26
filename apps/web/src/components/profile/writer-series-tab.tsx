"use client";

import Link from "next/link";
import { useState } from "react";
import { Toast, useToast } from "@/components/ui/toast";
import { OpenBookIcon, TrashIcon } from "@/components/ui/icons";
import type { SeriesSummary } from "@/server/series";

// The writer profile's Series tab — playlist cards, ONE shared
// implementation for the mobile and desktop writer profiles. Each card
// opens the public /series/{id} page (its "playlist page"); the thumbnail
// is the newest episode's cover. Series are CREATED from the editor when
// publishing (the optional Series picker), so the owner's empty state
// points there instead of offering an add button here.
export function WriterSeriesTab({
  series: initialSeries,
  isOwnProfile,
}: {
  series: SeriesSummary[];
  isOwnProfile: boolean;
}) {
  const [series, setSeries] = useState(initialSeries);
  const { toast, showToast } = useToast();

  async function removeSeries(item: SeriesSummary) {
    if (
      !window.confirm(
        `Delete the series "${item.title}"? Its articles stay published — they just leave the series.`,
      )
    )
      return;
    const response = await fetch(`/api/series/${item.id}`, { method: "DELETE" });
    if (response.ok) {
      setSeries((current) => current.filter((entry) => entry.id !== item.id));
    } else {
      showToast("Couldn't delete the series — try again.");
    }
  }

  if (series.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-text-muted">
        {isOwnProfile
          ? "No series yet — pick or create one in the editor's Series field when you publish."
          : "No series yet."}
      </p>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {series.map((item) => (
          <div key={item.id} className="group relative">
            <Link
              href={`/series/${item.id}`}
              className="block overflow-hidden rounded-card border border-border bg-surface transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div className="relative">
                {item.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
                  <img src={item.coverImageUrl} alt={`Cover image from the latest article in ${item.title}`} className="aspect-video w-full object-cover" />
                ) : (
                  <div className="flex aspect-video w-full items-center justify-center bg-message-input">
                    <OpenBookIcon className="size-6 text-text-muted" aria-hidden="true" />
                  </div>
                )}
                {/* Playlist-style episode count on the thumbnail. */}
                <span className="absolute bottom-2 right-2 rounded-pill bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {item.articleCount} {item.articleCount === 1 ? "article" : "articles"}
                </span>
              </div>
              <div className="p-3">
                <p className="line-clamp-2 text-sm font-semibold text-text">{item.title}</p>
                <p className="mt-1 text-[11px] text-text-muted">View full series</p>
              </div>
            </Link>
            {isOwnProfile && (
              <button
                type="button"
                aria-label={`Delete series ${item.title}`}
                onClick={() => removeSeries(item)}
                className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-canvas/80 text-text-muted transition-colors hover:text-error focus-visible:ring-2 focus-visible:ring-accent"
              >
                <TrashIcon className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
      </div>
      {isOwnProfile && (
        <p className="mt-4 text-xs text-text-muted">
          Add articles to a series from the editor&apos;s Series field when you write.
        </p>
      )}
      <Toast message={toast} />
    </div>
  );
}
