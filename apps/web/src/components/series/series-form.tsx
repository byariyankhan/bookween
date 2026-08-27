"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArticlePicker } from "@/components/series/article-picker";
import {
  SERIES_CARD,
  SERIES_DANGER,
  SERIES_INPUT,
  SERIES_LABEL,
  SERIES_PRIMARY,
  SERIES_ROW,
  SERIES_ROW_LABEL,
} from "@/components/series/series-shell";
import { DeleteArticleSheet } from "@/components/feed/delete-article-sheet";
import {
  MAX_SERIES_DESCRIPTION_LENGTH,
  MAX_SERIES_TITLE_LENGTH,
  type SeriesVisibility,
} from "@/lib/series";
import type { SeriesArticle } from "@/server/series";

type Mode =
  | { kind: "create"; addable: SeriesArticle[] }
  | { kind: "edit"; seriesId: string; articleCount: number };

// 06.16 Create Series and 06.17 Edit Series are the same screen asking
// the same questions — one component, two modes, so the two can never
// disagree about what a series is.
export function SeriesForm({
  mode,
  initialTitle = "",
  initialDescription = "",
  initialVisibility = "public",
}: {
  mode: Mode;
  initialTitle?: string;
  initialDescription?: string;
  initialVisibility?: SeriesVisibility;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [visibility, setVisibility] = useState<SeriesVisibility>(initialVisibility);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function toggleArticle(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    );
  }

  async function save() {
    const trimmed = title.trim();
    if (!trimmed || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      if (mode.kind === "edit") {
        const response = await fetch(`/api/series/${mode.seriesId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmed, description, visibility }),
        });
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Couldn't save the series — try again.");
        }
        router.push(`/series/${mode.seriesId}/manage`);
        router.refresh();
        return;
      }

      const response = await fetch("/api/series", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed, description, visibility }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        series?: { id: string };
        error?: string;
      };
      if (!response.ok || !body.series) {
        throw new Error(body.error ?? "Couldn't create the series — try again.");
      }

      // The chosen articles are a second call on purpose: the series has
      // to exist before anything can be filed into it. If this one fails
      // the series still exists and the writer lands on the screen that
      // can retry it, rather than losing the series they just named.
      if (selectedIds.length > 0) {
        await fetch(`/api/series/${body.series.id}/articles`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postIds: selectedIds }),
        });
      }

      router.push(`/series/${body.series.id}/manage`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong — try again.");
      setIsSaving(false);
    }
  }

  async function deleteSeries() {
    if (mode.kind !== "edit") return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch(`/api/series/${mode.seriesId}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Couldn't delete the series — try again.");
      }
      router.push("/series");
      router.refresh();
    } catch (caught) {
      setDeleteError(
        caught instanceof Error ? caught.message : "Couldn't delete the series — try again.",
      );
      setIsDeleting(false);
    }
  }

  return (
    <>
      <p className={SERIES_LABEL}>Series title</p>
      <input
        type="text"
        value={title}
        maxLength={MAX_SERIES_TITLE_LENGTH}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Letters & Memory"
        aria-label="Series title"
        className={SERIES_INPUT}
      />

      <p className={SERIES_LABEL}>Description</p>
      <textarea
        rows={3}
        value={description}
        maxLength={MAX_SERIES_DESCRIPTION_LENGTH}
        onChange={(event) => setDescription(event.target.value)}
        placeholder="What holds these articles together?"
        aria-label="Series description"
        className={`${SERIES_INPUT} resize-none leading-6`}
      />

      <div className={SERIES_CARD}>
        <div className={SERIES_ROW}>
          <span className={SERIES_ROW_LABEL}>Visibility</span>
          <button
            type="button"
            onClick={() => setVisibility((current) => (current === "public" ? "private" : "public"))}
            className="text-xs font-medium text-accent transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-accent"
          >
            {visibility === "public" ? "Public" : "Private"}
          </button>
        </div>
        {/* A private series hides the collection, never its articles —
            said plainly, because "Private" on a screen full of published
            work reads like it un-publishes something. */}
        <p className="text-[11px] leading-4 text-text-muted">
          {visibility === "public"
            ? "Anyone can open this series from your profile."
            : "Only you can see this series. The articles in it keep whatever visibility they already have."}
        </p>

        {mode.kind === "create" ? (
          <>
            <button
              type="button"
              onClick={() => setIsPickerOpen((open) => !open)}
              className={`${SERIES_ROW} w-full text-left`}
            >
              <span className={SERIES_ROW_LABEL}>Initial articles</span>
              <span className="text-xs text-accent">
                {selectedIds.length > 0 ? `${selectedIds.length} chosen` : "Choose articles"}
              </span>
            </button>
            {isPickerOpen && (
              <ArticlePicker
                articles={mode.addable}
                selectedIds={selectedIds}
                onToggle={toggleArticle}
                emptyMessage="Nothing to add yet — write an article, or free one up from the series it is already in."
              />
            )}
          </>
        ) : (
          <div className={SERIES_ROW}>
            <span className={SERIES_ROW_LABEL}>Articles</span>
            <span className="text-xs text-text-muted">{mode.articleCount}</span>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs text-error">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={() => void save()}
        disabled={isSaving || !title.trim()}
        className={SERIES_PRIMARY}
      >
        {isSaving
          ? mode.kind === "create"
            ? "Creating..."
            : "Saving..."
          : mode.kind === "create"
            ? "Create series"
            : "Save changes"}
      </button>

      {mode.kind === "edit" && (
        <button type="button" onClick={() => setIsDeleteOpen(true)} className={SERIES_DANGER}>
          Delete series
        </button>
      )}

      {isDeleteOpen && (
        <DeleteArticleSheet
          isDeleting={isDeleting}
          error={deleteError}
          onCancel={() => {
            if (!isDeleting) setIsDeleteOpen(false);
          }}
          onDelete={deleteSeries}
          heading="Delete Series?"
          description="The articles stay exactly as they are — published or draft. They just stop belonging to this series."
        />
      )}
    </>
  );
}
