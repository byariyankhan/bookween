import Link from "next/link";
import type { ReactNode } from "react";
import { FeedGrid } from "@/components/feed/feed-grid";
import { Navbar } from "@/components/navigation/navbar";
import type { PostPreview } from "@/lib/types";

const PAGE_LINK =
  "rounded-pill bg-surface px-4 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text";

// One shell for both hub kinds. A category page and a topic page differ only
// in what they say above the grid and where they point sideways, so they are
// slots on one component rather than two pages that will drift.
export function TaxonomyHub({
  eyebrow,
  title,
  description,
  posts,
  total,
  page,
  pageCount,
  hrefFor,
  crossLinks,
  emptyMessage,
}: {
  eyebrow: ReactNode;
  title: string;
  description?: string | null;
  posts: PostPreview[];
  // Real count across every page, and where this page sits. Prev/Next are
  // plain links to `?page=N` — server-rendered, so a crawler walks the whole
  // archive the same way a reader does.
  total: number;
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
  crossLinks?: ReactNode;
  emptyMessage: string;
}) {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="mx-auto w-full max-w-[1120px] px-4 pb-16 pt-6 md:px-8 md:pt-10">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">{eyebrow}</p>
        <h1 className="mt-1 text-[24px] font-bold leading-snug text-text md:text-[32px]">{title}</h1>
        {description && (
          <p className="mt-2 max-w-[560px] text-sm leading-6 text-text-secondary">{description}</p>
        )}
        <p className="mt-2 text-sm text-text-muted">
          {total} {total === 1 ? "article" : "articles"}
          {pageCount > 1 && ` · page ${page} of ${pageCount}`}
        </p>
        {crossLinks}
        <div className="mt-8">
          {posts.length > 0 ? (
            <FeedGrid posts={posts} maxColumns={3} />
          ) : (
            <p className="py-12 text-center text-sm text-text-muted">{emptyMessage}</p>
          )}
        </div>
        {pageCount > 1 && (
          <nav aria-label="Pages" className="mt-10 flex items-center justify-between gap-4">
            {page > 1 ? (
              <Link rel="prev" href={hrefFor(page - 1)} className={PAGE_LINK}>
                ← Newer
              </Link>
            ) : (
              <span />
            )}
            {page < pageCount ? (
              <Link rel="next" href={hrefFor(page + 1)} className={PAGE_LINK}>
                Older →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </main>
    </div>
  );
}

// The pill row that links a category to its topics, and a topic back to its
// category. These links are the point of the hubs as much as the articles
// are: they are what turns seventy-five separate pages into a structure a
// crawler can walk.
export function HubLinkRow({ children }: { children: ReactNode }) {
  return <div className="mt-4 flex flex-wrap gap-2">{children}</div>;
}
