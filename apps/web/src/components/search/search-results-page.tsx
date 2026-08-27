"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { WriterBadge } from "@/components/verification/writer-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Navbar } from "@/components/navigation/navbar";
import { SearchIcon, XIcon } from "@/components/ui/icons";
import { FeedGrid } from "@/components/feed/feed-grid";
import type { PostPreview } from "@/lib/types";
import type {
  SearchTagResult,
  SearchTab,
  SearchWriterResult,
} from "@/lib/fixtures/search-results";

type SearchResponse = {
  articles: PostPreview[];
  writers: SearchWriterResult[];
  tags: SearchTagResult[];
  relatedTags: string[];
  suggestedWriters: SearchWriterResult[];
};

const EMPTY_RESULTS: SearchResponse = {
  articles: [],
  writers: [],
  tags: [],
  relatedTags: [],
  suggestedWriters: [],
};

const tabs: Array<{ value: SearchTab; label: string }> = [
  { value: "articles", label: "Articles" },
  { value: "writers", label: "Writers" },
  { value: "tags", label: "Tags" },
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
    <form onSubmit={handleSubmit} className="relative">
      <SearchIcon className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder="Search articles, writers, tags..."
        className="h-12 w-full rounded-xl border border-[#1E2A3A] bg-message-input pl-[52px] pr-12 text-base font-medium text-text placeholder:text-text-muted outline-none transition-colors focus:border-accent sm:h-[52px]"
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
    <article className="flex items-center justify-between gap-4 border-b border-[#192330] py-5 transition-colors hover:bg-white/[0.02]">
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

function TagResultRow({ tag }: { tag: SearchTagResult }) {
  return (
    <Link
      href={getSearchHref(tag.name, "tags")}
      className="flex items-center justify-between gap-4 border-b border-[#192330] py-5 transition-colors hover:bg-white/[0.02] focus-visible:ring-2 focus-visible:ring-accent"
    >
      <div>
        <h2 className="text-base font-semibold text-accent">{tag.displayName}</h2>
        <p className="mt-1 text-[13px] text-body">
          {tag.articleCount} articles about {tag.name}
        </p>
      </div>
      <p className="shrink-0 text-[11px] text-text-muted">
        {formatCount(tag.followerCount)} followers
      </p>
    </Link>
  );
}

function RelatedTagsCard({ tags }: { tags: string[] }) {
  return (
    <section className="rounded-card bg-surface p-5">
      <h2 className="text-[15px] font-semibold text-text">Related Tags</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <Link
            key={tag}
            href={getSearchHref(tag, "tags")}
            className="rounded-pill bg-message-input px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            #{tag}
          </Link>
        ))}
      </div>
    </section>
  );
}

function WritersToFollowCard({
  writers,
  followingMap,
  onFollowToggle,
}: {
  writers: SearchWriterResult[];
  followingMap: Record<string, boolean>;
  onFollowToggle: (writerId: string) => void;
}) {
  return (
    <section className="rounded-card bg-surface p-5">
      <h2 className="text-[15px] font-semibold text-text">Writers to Follow</h2>
      <div className="mt-4 space-y-4">
        {writers.map((writer) => (
          <div key={writer.id} className="flex items-center justify-between gap-3">
            <Link
              href={`/id/${writer.username}`}
              className="flex min-w-0 items-center gap-2.5 rounded-control focus-visible:ring-2 focus-visible:ring-accent"
            >
              <UserAvatar
          name={writer.name}
          image={writer.image}
          initials={writer.initials}
          color={writer.color}
          className="size-9 text-sm"
        />
              <div className="min-w-0">
                <p className="flex min-w-0 items-center gap-1 text-[13px] font-semibold text-text">
                  <span className="truncate">{writer.name}</span>
                  <WriterBadge slug={writer.badgeSlug} className="size-3" />
                </p>
                <p className="truncate text-[11px] text-text-muted">{writer.bio}</p>
              </div>
            </Link>
            <FollowButton
              writer={writer}
              isFollowing={followingMap[writer.id] ?? writer.isFollowing}
              onToggle={onFollowToggle}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function EmptyState({ query }: { query: string }) {
  return (
    <section className="flex min-h-[360px] flex-col items-center justify-center border-b border-[#192330] px-4 text-center">
      <SearchIcon className="size-10 text-text-muted" aria-hidden="true" />
      <h2 className="mt-4 text-base font-medium text-text">
        No results for &quot;{query}&quot;
      </h2>
      <p className="mt-1 text-[13px] text-text-muted">
        Try different keywords or check your spelling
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

  useEffect(() => {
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

  const activeResults =
    activeTab === "articles"
      ? results.articles
      : activeTab === "writers"
        ? results.writers
        : results.tags;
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
      results.suggestedWriters.find((writer) => writer.id === writerId)?.isFollowing ??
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

      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-10 sm:px-10 lg:px-20">
        <LargeSearchBar
          query={query}
          onQueryChange={setQuery}
          onSubmit={handleSubmit}
        />

        <div className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text-muted">
            {count} results for &quot;{debouncedQuery}&quot;
          </p>

          <div className="flex gap-2 overflow-x-auto">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.value;

              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => handleTabChange(tab.value)}
                  className={`shrink-0 rounded-pill px-4 py-2 text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                    isActive
                      ? "bg-accent font-semibold text-accent-contrast"
                      : "bg-surface font-medium text-text-muted hover:bg-surface-hover"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_260px]">
          <section aria-label="Search results" className="min-w-0">
            {visibleResults.length > 0 ? (
              <>
                {/* The same card the feed uses. This was a bespoke
                    horizontal row with no cover image, so the same post
                    looked like a different thing here than anywhere else. */}
                {activeTab === "articles" && (
                  <FeedGrid posts={visibleResults as PostPreview[]} maxColumns={3} />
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

                {activeTab === "tags" &&
                  (visibleResults as SearchTagResult[]).map((tag) => (
                    <TagResultRow key={tag.name} tag={tag} />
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

          <aside className="hidden space-y-8 sm:block">
            <RelatedTagsCard tags={results.relatedTags} />
            <WritersToFollowCard
              writers={results.suggestedWriters}
              followingMap={followingMap}
              onFollowToggle={handleFollowToggle}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}
