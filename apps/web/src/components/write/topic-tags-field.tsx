"use client";

import { useState } from "react";
import { MAX_TOPIC_TAGS } from "@/lib/taxonomy";
import { useTaxonomy } from "@/lib/use-taxonomy";

// The article's canonical TOPIC TAGS (up to MAX_TOPIC_TAGS) — the
// fine-grained slugs personalization matches against reader interests.
// Topics belong to the article's selected PRIMARY CATEGORY: the picker
// only offers that category's topics (founder's rule — a topic must fit
// its category), and the draft API re-enforces the same server-side.
// Values are slugs; labels are display-only.
export function TopicTagsField({
  primaryCategory,
  topicTags,
  onTopicTagsChange,
}: {
  primaryCategory: string | null;
  topicTags: string[];
  onTopicTagsChange: (topicTags: string[]) => void;
}) {
  const { categories, topics } = useTaxonomy();
  const [isOpen, setIsOpen] = useState(false);
  const options = primaryCategory
    ? topics.filter((tag) => tag.primary === primaryCategory)
    : [];
  const labelOf = (slug: string) => topics.find((tag) => tag.slug === slug)?.label ?? slug;

  function toggle(slug: string) {
    if (topicTags.includes(slug)) {
      onTopicTagsChange(topicTags.filter((value) => value !== slug));
    } else if (topicTags.length < MAX_TOPIC_TAGS) {
      onTopicTagsChange([...topicTags, slug]);
    }
  }

  return (
    // The menu hangs off THIS element, not off the "+ Add topic" button.
    // The button shares a wrapping row with the chips, so every topic
    // picked moved it — and the menu moved with it, a new position on
    // every selection. The field itself does not move: it is a grid cell
    // below wide, and the full sidebar width at wide.
    <div className="relative">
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
            {labelOf(slug)}
            <span aria-hidden="true">&times;</span>
          </button>
        ))}
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="inline-flex items-center rounded-pill bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:text-text"
        >
          + Add topic
        </button>
      </div>
      {isOpen && (
        <>
          <button
            type="button"
            aria-label="Close topics menu"
            className="fixed inset-0 z-overlay cursor-default bg-transparent"
            onClick={() => setIsOpen(false)}
          />
          {/* Right-aligned below wide because this field is the metadata
                grid's second column — that cell starts past the column's
                midpoint, so a left-aligned 240px menu would run off the
                right edge of a phone. The cap is the VIEWPORT, not the
                cell (`max-w-full` would clamp the menu to a 167px cell and
                clip every label). At wide the field is the full sidebar,
                so the menu goes back under the button. */}
              <div className="absolute right-0 top-[calc(100%+6px)] z-[80] w-60 max-w-[calc(100vw-2.5rem)] rounded-card border border-border bg-popup shadow-card wide:left-0 wide:right-auto">
            {primaryCategory === null ? (
              <p className="px-4 py-3 text-sm text-text-muted">
                Choose a category first — topics belong to the category.
              </p>
            ) : (
              <>
                <p className="border-b border-border px-3 pb-2 pt-2.5 text-[10px] font-semibold uppercase tracking-wide text-text-muted">
                  {categories.find((c) => c.slug === primaryCategory)?.label ?? primaryCategory}{" "}
                  topics
                </p>
                <ul role="listbox" aria-multiselectable="true" className="max-h-64 overflow-y-auto p-1.5">
                  {options.map((tag) => {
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
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
