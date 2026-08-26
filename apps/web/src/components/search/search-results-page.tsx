"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { WriterBadge } from "@/components/verification/writer-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Navbar } from "@/components/navigation/navbar";
import { SearchIcon, XIcon } from "@/components/ui/icons";
import type {
  SearchArticleResult,
  SearchTagResult,
  SearchTab,
  SearchWriterResult,
} from "@/lib/fixtures/search-results";

type SearchResponse = {
  articles: SearchArticleResult[];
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

function ImagePlaceholderIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-[21px] w-7 text-text-muted/10"
      viewBox="0 0 40 30"
      fill="currentColor"
    >
      <path d="M 0 4 C 0 2 2 0 4 0 L 36 0 C 38 0 40 2 40 4 L 40 26 C 40 28 38 30 36 30 L 4 30 C 2 30 0 28 0 26 L 0 4 Z M 28 10 C 28 7.8 29.8 6 32 6 C 34.2 6 36 7.8 36 10 C 36 12.2 34.2 14 32 14 C 29.8 14 28 12.2 28 10 Z M 4 24 L 12 16 L 18 22 L 26 12 L 36 24 L 4 24 Z" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg aria-hidden="true" className="h-2 w-3" viewBox="0 0 16 10" fill="currentColor">
      <path d="M 0 5 C 2.5 0.8 5.5 0 8 0 C 10.5 0 13.5 0.8 16 5 C 13.5 9.2 10.5 10 8 10 C 5.5 10 2.5 9.2 0 5 Z M 8 2.5 C 6.6 2.5 5.5 3.6 5.5 5 C 5.5 6.4 6.6 7.5 8 7.5 C 9.4 7.5 10.5 6.4 10.5 5 C 10.5 3.6 9.4 2.5 8 2.5 Z" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg aria-hidden="true" className="h-[9px] w-2.5" viewBox="0 0 11 10" fill="currentColor">
      <path d="M 5.5 1 C 4.2 -0.2 2.2 -0.3 1 0.8 C -0.2 2 -0.2 4 0.8 5.2 L 5.5 10 L 10.2 5.2 C 11.2 4 11.2 2 10 0.8 C 8.8 -0.3 6.8 -0.2 5.5 1 Z" />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg aria-hidden="true" className="size-2.5" viewBox="0 0 12 12" fill="currentColor">
      <path d="M 1.5 0 L 10.5 0 C 11.3 0 12 0.7 12 1.5 L 12 7 C 12 7.8 11.3 8.5 10.5 8.5 L 5 8.5 L 2 11.5 C 1.6 11.9 1 11.6 1 11 L 1 8.5 C 0.4 8.5 0 7.8 0 7 L 0 1.5 C 0 0.7 0.7 0 1.5 0 Z" />
    </svg>
  );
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

function ResultMeta({ article }: { article: SearchArticleResult }) {
  return (
    <div className="mt-2 flex min-w-0 flex-wrap items-center gap-3 text-[11px] leading-4 text-text-muted">
      <Link
        href={`/id/${article.author.username}`}
        className="inline-flex items-center gap-2 rounded-full transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
      >
        <UserAvatar
          name={article.author.name}
          image={article.author.image}
          initials={article.author.initials}
          color={article.author.color}
          className="size-[22px] text-[8px]"
        />
        <span className="inline-flex items-center gap-1 text-xs font-medium">{article.author.name}<WriterBadge slug={article.author.badgeSlug} className="size-3" /></span>
      </Link>
      <span>&middot;</span>
      <span className="inline-flex items-center gap-1 font-medium">
        <span className="text-text-muted"><EyeIcon /></span>
        {formatCount(article.stats.views)}
      </span>
      <span className="inline-flex items-center gap-1 font-medium">
        <span className="text-accent"><HeartIcon /></span>
        {article.stats.likes}
      </span>
      <span className="inline-flex items-center gap-1 font-medium">
        <span className="text-accent"><CommentIcon /></span>
        {article.stats.comments}
      </span>
      <span>&middot;</span>
      <time>{article.publishedAt}</time>
    </div>
  );
}

function ArticleResultRow({ article }: { article: SearchArticleResult }) {
  return (
    <article className="group flex gap-4 border-b border-[#192330] py-5 transition-colors hover:bg-white/[0.02]">
      <Link
        href={`/p/${article.id}`}
        aria-label={article.title}
        className="relative flex h-[84px] w-[120px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-cover bg-center sm:h-[110px] sm:w-40"
        style={{ backgroundColor: article.thumbnailTone }}
      >
        <ImagePlaceholderIcon />
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-[3px] text-[10px] font-medium leading-none text-text">
          {article.readMinutes} min
        </span>
      </Link>

      <div className="min-w-0 flex-1">
        <Link
          href={`/p/${article.id}`}
          className="text-base font-semibold leading-[22px] text-text transition-colors group-hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
        >
          {article.title}
        </Link>
        <p className="mt-2 overflow-hidden text-[13px] leading-5 text-body [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">
          {article.description}
        </p>
        <ResultMeta article={article} />
      </div>
    </article>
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
                {activeTab === "articles" &&
                  (visibleResults as SearchArticleResult[]).map((article) => (
                    <ArticleResultRow key={article.id} article={article} />
                  ))}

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
