"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { WriterBadge } from "@/components/verification/writer-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Navbar } from "@/components/navigation/navbar";
import { ArrowLeftIcon, SearchIcon, XIcon } from "@/components/ui/icons";
import { FeedGrid } from "@/components/feed/feed-grid";
import type { PostPreview } from "@/lib/types";
import type { SearchTab, SearchWriterResult } from "@/lib/search";

type SearchResponse = {
  articles: PostPreview[];
  writers: SearchWriterResult[];
};

const EMPTY_RESULTS: SearchResponse = { articles: [], writers: [] };

// 03.03 (890:167) draws two filter pills, Articles and Writers. Tags is
// gone: it had no destination of its own — a tag "result" only ever ran the
// same search again with the tag as the query — and the articles tab already
// matches a tag typed into the box. `searchTags`, `getRelatedTags` and
// `getSuggestedWriters` went with it; they were still being run and
// serialised on every request long after the last thing that drew them.
const tabs: Array<{ value: SearchTab; label: string }> = [
  { value: "articles", label: "Articles" },
  { value: "writers", label: "Writers" },
];

function formatCount(value: number) {
  if (value >= 1_000_000) {
    return `${Number((value / 1_000_000).toFixed(1))}M`;
  }

  if (value >= 1_000) {
    return `${Number((value / 1_000).toFixed(1))}K`;
  }

  return String(value);
}

function getSearchHref(query: string, tab: SearchTab) {
  const params = new URLSearchParams();
  const trimmedQuery = query.trim();

  if (trimmedQuery) {
    params.set("q", trimmedQuery);
  }

  params.set("tab", tab);
  return `/search?${params.toString()}`;
}

function LargeSearchBar({
  query,
  onQueryChange,
  onSubmit,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    // 890:160: 720px wide, 48px tall, 12px radius, on the card surface with
    // a hairline border. It used to run the full width of the page and sat
    // on a stale pre-01 blue (#1E2A3A / message-input).
    <form onSubmit={handleSubmit} className="relative w-full max-w-[720px]">
      <SearchIcon className="pointer-events-none absolute left-[14px] top-1/2 size-[18px] -translate-y-1/2 text-text-muted" />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder="Search articles, writers, tags..."
        className="h-12 w-full rounded-card border border-border bg-card pl-[42px] pr-12 text-sm text-text placeholder:text-text-muted outline-none transition-colors focus:border-accent"
      />
      {query && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onQueryChange("")}
          className="absolute right-4 top-1/2 -translate-y-1/2 rounded-control px-2 py-1 text-text-muted transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </button>
      )}
    </form>
  );
}

function FollowButton({
  writer,
  isFollowing,
  onToggle,
}: {
  writer: SearchWriterResult;
  isFollowing: boolean;
  onToggle: (writerId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onToggle(writer.id)}
      className={`rounded-md border border-accent px-3 py-1.5 text-[11px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
        isFollowing
          ? "bg-accent text-accent-contrast"
          : "bg-transparent text-accent hover:bg-accent hover:text-accent-contrast"
      }`}
    >
      {isFollowing ? "Following" : "Follow"}
    </button>
  );
}

function WriterResultRow({
  writer,
  isFollowing,
  onFollowToggle,
}: {
  writer: SearchWriterResult;
  isFollowing: boolean;
  onFollowToggle: (writerId: string) => void;
}) {
  return (
    <article className="flex items-center justify-between gap-4 border-b border-border py-5 transition-colors hover:bg-white/[0.02]">
      <Link
        href={`/id/${writer.username}`}
        className="flex min-w-0 items-center gap-3 rounded-control focus-visible:ring-2 focus-visible:ring-accent"
      >
        <UserAvatar
          name={writer.name}
          image={writer.image}
          initials={writer.initials}
          color={writer.color}
          className="size-9 text-sm"
        />
        <div className="min-w-0">
          <h2 className="flex min-w-0 items-center gap-1.5 text-base font-semibold text-text"><span className="truncate">{writer.name}</span><WriterBadge slug={writer.badgeSlug} /></h2>
          <p className="mt-1 truncate text-[13px] text-body">{writer.bio}</p>
          <p className="mt-1 text-[11px] text-text-muted">
            {formatCount(writer.followers)} followers &middot; {writer.articles} articles
          </p>
        </div>
      </Link>
      <FollowButton writer={writer} isFollowing={isFollowing} onToggle={onFollowToggle} />
    </article>
  );
}

// Two states, not one. Before this screen fetched nothing on open, an
// empty box could only ever mean "no matches", so it said so — and with a
// blank query that read as `No results for ""`, which is both wrong and a
// little insulting to someone who has not typed anything yet.
function EmptyState({ query }: { query: string }) {
  const hasQuery = query.trim().length > 0;

  return (
    <section className="flex flex-col items-center justify-center px-4 py-14 text-center">
      <SearchIcon className="size-9 text-text-muted" aria-hidden="true" />
      <h2 className="mt-4 text-base font-medium text-text">
        {hasQuery ? `No results for "${query}"` : "Search bookween"}
      </h2>
      <p className="mt-1 text-[13px] text-text-muted">
        {hasQuery
          ? "Try different keywords or check your spelling"
          : "Find articles by title or topic, and writers by name."}
      </p>
    </section>
  );
}

export function SearchResultsPage({
  initialQuery,
  initialTab,
}: {
  initialQuery: string;
  initialTab: SearchTab;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<SearchTab>(initialTab);
  const [visibleLimit, setVisibleLimit] = useState(5);
  const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});
  const [results, setResults] = useState<SearchResponse>(EMPTY_RESULTS);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
      setVisibleLimit(5);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    router.replace(getSearchHref(debouncedQuery, activeTab), { scroll: false });
  }, [activeTab, debouncedQuery, router]);

  // No request at all until there is a query. Opening this screen used to
  // fetch immediately with an empty q, which the server answered with every
  // published article — a full scan and a full page of results nobody had
  // asked for, on every visit.
  //
  // Clearing the box does not need to clear `results`: what is shown is
  // DERIVED from hasQuery below, so the stale rows are simply not read.
  // Blanking them here instead would be a setState in an effect body, which
  // costs a second render to reach the same screen.
  useEffect(() => {
    if (!debouncedQuery.trim()) return;

    let cancelled = false;
    fetch(`/api/search?q=${encodeURIComponent(debouncedQuery)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: SearchResponse | null) => {
        if (!cancelled && data) setResults(data);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const hasQuery = debouncedQuery.trim().length > 0;
  const activeResults = !hasQuery
    ? EMPTY_RESULTS.articles
    : activeTab === "articles"
      ? results.articles
      : results.writers;
  const visibleResults = activeResults.slice(0, visibleLimit);
  const hasMore = visibleLimit < activeResults.length;
  const count = activeResults.length;

  function handleSubmit() {
    router.push(getSearchHref(query, activeTab));
    setDebouncedQuery(query);
  }

  function handleFollowToggle(writerId: string) {
    const nextFollowing = !(
      followingMap[writerId] ??
      results.writers.find((writer) => writer.id === writerId)?.isFollowing ??
      false
    );

    setFollowingMap((currentMap) => ({ ...currentMap, [writerId]: nextFollowing }));
    void fetch(`/api/follow/${writerId}`, { method: nextFollowing ? "POST" : "DELETE" });
  }

  function handleTabChange(tab: SearchTab) {
    setActiveTab(tab);
    setVisibleLimit(5);
  }

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar hideSearch />

      {/* 03.03 Search & Explore — Desktop (890:156). The frame is a single
          centred column: 1560 wide at x=180 in a 1920 canvas, with a back
          button above a 720px search bar, the result count and the filter
          pills stacked under it, and three result cards across.
          It draws **no Related Tags / Writers to Follow sidebar** — the
          column runs the full measure. Dropped rather than hidden at a
          breakpoint, the same call 03.01 forces for the home sidebar; the
          founder's to reverse. */}
      {/* The top of this screen was mostly air: 24px above the back button,
          then 16 to the search bar, 20 to the count, 16 to the pills and 36
          to the first card — 112px of gaps before any content, on a phone
          where the fold is the whole design. Tightened to a single rhythm
          (12 / 12 / 16 / 16 / 24) so the search bar is the first thing under
          the navbar and results start above the fold. */}
      <main className="mx-auto w-full max-w-[1640px] px-4 pb-20 pt-3 sm:px-8 lg:px-10 lg:pt-6">
        {/* -ml-3, not -ml-2: at -8px the icon's BOX lined up with the search
            bar's left edge, but the arrow is drawn from x=5 of a 24-unit
            viewBox, so its ink landed ~4px inside and read as indented.
            -12px aligns what the eye actually sees; the 36px hit area is
            unchanged. */}
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back"
          className="-ml-3 flex size-9 items-center justify-center rounded-full text-text transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>

        <div className="mt-3">
          <LargeSearchBar
            query={query}
            onQueryChange={setQuery}
            onSubmit={handleSubmit}
          />
        </div>

        {/* The frame stacks these: the count on its own line, the pills
            under it — not opposite ends of one row, which at the 1560px
            measure stranded the pills at the far right. The count only
            exists once a search has run; before that there is no number to
            report and printing one is a claim about nothing. */}
        {hasQuery && (
          <p className="mt-4 text-[13px] text-text-muted">
            {count} {count === 1 ? "result" : "results"} for &quot;{debouncedQuery}&quot;
          </p>
        )}

        <div className="mt-4 flex gap-2 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.value;

            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => handleTabChange(tab.value)}
                className={`shrink-0 rounded-pill px-4 py-2 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                  isActive
                    ? "bg-card text-text"
                    : "border border-border text-text-muted hover:bg-surface"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <section aria-label="Search results" className="mt-6 min-w-0">
          {visibleResults.length > 0 ? (
            <>
              {/* The same card the feed uses. This was a bespoke
                  horizontal row with no cover image, so the same post
                  looked like a different thing here than anywhere else. */}
              {activeTab === "articles" && (
                <FeedGrid posts={visibleResults as PostPreview[]} />
              )}

              {activeTab === "writers" &&
                (visibleResults as SearchWriterResult[]).map((writer) => (
                  <WriterResultRow
                    key={writer.id}
                    writer={writer}
                    isFollowing={followingMap[writer.id] ?? writer.isFollowing}
                    onFollowToggle={handleFollowToggle}
                  />
                ))}

              {hasMore && (
                <div className="pt-6 text-center">
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleLimit((currentLimit) => currentLimit + 5)
                    }
                    className="text-[13px] font-medium text-accent transition-colors hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    Load more results
                  </button>
                </div>
              )}
            </>
          ) : (
            <EmptyState query={debouncedQuery} />
          )}
        </section>
      </main>
    </div>
  );
}
