"use client";

import { useState } from "react";
import { MAX_TOPIC_TAGS, PRIMARY_CATEGORIES, TOPIC_TAGS, topicLabel } from "@/lib/taxonomy";

// The article's canonical TOPIC TAGS (up to MAX_TOPIC_TAGS) — the
// fine-grained slugs personalization matches against reader interests.
// Distinct from Keywords, which stay free text for search/SEO. Values are
// slugs; labels are display-only.
export function TopicTagsField({
  topicTags,
  onTopicTagsChange,
}: {
  topicTags: string[];
  onTopicTagsChange: (topicTags: string[]) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);

  function toggle(slug: string) {
    if (topicTags.includes(slug)) {
      onTopicTagsChange(topicTags.filter((value) => value !== slug));
    } else if (topicTags.length < MAX_TOPIC_TAGS) {
      onTopicTagsChange([...topicTags, slug]);
    }
  }

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
        Topics <span className="normal-case">({topicTags.length}/{MAX_TOPIC_TAGS})</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {topicTags.map((slug) => (
          <button
            key={slug}
            type="button"
            onClick={() => toggle(slug)}
            title="Remove topic"
            className="inline-flex items-center gap-1.5 rounded-pill bg-accent/[0.12] px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/20"
          >
            {topicLabel(slug)}
            <span aria-hidden="true">&times;</span>
          </button>
        ))}
        <div className="relative inline-block">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            onClick={() => setIsOpen((open) => !open)}
            className="inline-flex items-center rounded-pill bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:text-text"
          >
            + Add topic
          </button>
          {isOpen && (
            <>
              <button
                type="button"
                aria-label="Close topics menu"
                className="fixed inset-0 z-overlay cursor-default bg-transparent"
                onClick={() => setIsOpen(false)}
              />
              <ul
                role="listbox"
                aria-multiselectable="true"
                className="absolute left-0 top-[calc(100%+6px)] z-[80] max-h-72 w-60 overflow-y-auto rounded-card border border-border bg-popup p-1.5 shadow-card"
              >
                {PRIMARY_CATEGORIES.map((primary) => {
                  const topics = TOPIC_TAGS.filter((tag) => tag.primary === primary.slug);
                  if (topics.length === 0) return null;
                  return (
                    <li key={primary.slug}>
                      <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-text-muted">
                        {primary.label}
                      </p>
                      <ul>
                        {topics.map((tag) => {
                          const isSelected = topicTags.includes(tag.slug);
                          const isDisabled = !isSelected && topicTags.length >= MAX_TOPIC_TAGS;
                          return (
                            <li key={tag.slug}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                disabled={isDisabled}
                                onClick={() => toggle(tag.slug)}
                                className={`flex w-full items-center justify-between rounded-control px-3 py-2 text-left text-sm transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40 ${
                                  isSelected ? "text-accent" : "text-text"
                                }`}
                              >
                                {tag.label}
                                {isSelected && <span aria-hidden="true">✓</span>}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
