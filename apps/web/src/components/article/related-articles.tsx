"use client";

import { useState } from "react";
import { ArticleCard } from "@/components/feed/post-card";
import type { PostPreview } from "@/lib/types";

const COLLAPSED_COUNT = 3;
const EXPANDED_COUNT = 7;

// Mobile Related Articles (founder's spec): the same cards as the desktop
// rail, first 3, "See more" expands to 7, "See less" collapses back to 3.
export function RelatedArticles({ posts }: { posts: PostPreview[] }) {
  const [expanded, setExpanded] = useState(false);

  if (posts.length === 0) return null;

  const visible = posts.slice(0, expanded ? EXPANDED_COUNT : COLLAPSED_COUNT);
  const canToggle = posts.length > COLLAPSED_COUNT;

  return (
    <section aria-label="Related articles">
      <h2 className="text-base font-bold text-text">Related Articles</h2>
      <div className="mt-4 space-y-5">
        {visible.map((post) => (
          <ArticleCard key={post.id} post={post} />
        ))}
      </div>
      {canToggle && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="mt-5 w-full rounded-control border border-border py-2.5 text-sm font-semibold text-accent transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
        >
          {expanded ? "See less" : "See more"}
        </button>
      )}
    </section>
  );
}
