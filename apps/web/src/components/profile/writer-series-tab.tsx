import Link from "next/link";
import { OpenBookIcon } from "@/components/ui/icons";
import type { SeriesSummary } from "@/server/series";

// The writer profile's Series tab — playlist cards, ONE shared
// implementation for the mobile and desktop writer profiles. Each card
// opens the public /series/{id} page (its "playlist page"); the thumbnail
// is the newest episode's cover.
//
// Creating, renaming, reordering and deleting all live at /series
// (06.14-06.18). They used to be split — created in the editor, deleted
// from a trash button on this card — which meant two half-answers to
// "where do I manage my series" and no answer at all to "what order do
// they read in". This tab is the shelf as a reader sees it, plus the way
// in for its owner.
export function WriterSeriesTab({
  series,
  isOwnProfile,
}: {
  series: SeriesSummary[];
  isOwnProfile: boolean;
}) {
  if (series.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-text-muted">No series yet.</p>
        {isOwnProfile && (
          <Link
            href="/series"
            className="mt-4 inline-flex h-10 items-center justify-center rounded-pill bg-accent px-5 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90"
          >
            Create a series
          </Link>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {series.map((item) => (
          <Link
            key={item.id}
            href={`/series/${item.id}`}
            className="block overflow-hidden rounded-card border border-border bg-surface transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-accent"
          >
            <div className="relative">
              {item.coverImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
                <img
                  src={item.coverImageUrl}
                  alt={`Cover image from the latest article in ${item.title}`}
                  className="aspect-video w-full object-cover"
                />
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
              <p className="mt-1 text-[11px] text-text-muted">
                {item.visibility === "private" ? "Private · only you" : "View full series"}
              </p>
            </div>
          </Link>
        ))}
      </div>
      {isOwnProfile && (
        <Link
          href="/series"
          className="mt-4 inline-flex text-xs font-semibold text-accent transition-opacity hover:opacity-80"
        >
          Manage series &rsaquo;
        </Link>
      )}
    </div>
  );
}
