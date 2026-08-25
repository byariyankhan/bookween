"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type CategoryRow = {
  slug: string;
  label: string;
  isActive: boolean;
  postCount: number;
  topicCount: number;
};
export type TopicRow = {
  slug: string;
  label: string;
  primary: string;
  isActive: boolean;
  postCount: number;
};

// The founder's Categories screen: the article taxonomy (primary
// categories + topic tags), fully manageable — add, rename, re-parent,
// activate/deactivate, delete. Everything talks to the
// /api/admin/taxonomy/* routes (admin re-checked server-side); the editor
// pickers, interests pickers, and publish/draft validation all read the
// same tables live, so a change here applies platform-wide with no
// deploy. Deleting shows the real usage count first — published posts
// keep a deleted slug as inert history, so nothing breaks retroactively.
export function TaxonomyManager({
  categories,
  topics,
}: {
  categories: CategoryRow[];
  topics: TopicRow[];
}) {
  const router = useRouter();
  const [selectedPrimary, setSelectedPrimary] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ kind: "category" | "topic"; slug: string } | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editPrimary, setEditPrimary] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newTopic, setNewTopic] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleTopics = selectedPrimary
    ? topics.filter((topic) => topic.primary === selectedPrimary)
    : topics;
  const categoryLabel = (slug: string) =>
    categories.find((category) => category.slug === slug)?.label ?? slug;

  async function call(url: string, method: string, body?: Record<string, unknown>) {
    setIsBusy(true);
    setError(null);
    const response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    setIsBusy(false);
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Something went wrong — try again.");
      return false;
    }
    router.refresh();
    return true;
  }

  async function saveEdit() {
    if (!editing) return;
    const base =
      editing.kind === "category"
        ? `/api/admin/taxonomy/categories/${editing.slug}`
        : `/api/admin/taxonomy/topics/${editing.slug}`;
    const body: Record<string, unknown> = { label: editLabel.trim() };
    if (editing.kind === "topic") body.primary = editPrimary;
    if (await call(base, "PATCH", body)) setEditing(null);
  }

  async function remove(kind: "category" | "topic", row: CategoryRow | TopicRow) {
    const usage =
      kind === "category"
        ? `${row.postCount} published article(s) use it and ${(row as CategoryRow).topicCount} topic(s) under it will be deleted too`
        : `${row.postCount} published article(s) carry it`;
    if (
      !window.confirm(
        `Delete "${row.label}"? ${usage}. Existing articles keep working — the slug just stops being offered or accepted for new content. This can't be undone.`,
      )
    ) {
      return;
    }
    const base =
      kind === "category"
        ? `/api/admin/taxonomy/categories/${row.slug}`
        : `/api/admin/taxonomy/topics/${row.slug}`;
    await call(base, "DELETE");
  }

  const inputClass =
    "rounded-lg border border-admin-border bg-admin-sidebar px-3 py-2 text-[13px] text-text outline-none placeholder:text-text-muted focus:border-accent";

  return (
    <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
      {error && (
        <p className="fixed bottom-6 right-6 z-50 rounded-lg border border-admin-danger bg-admin-surface px-4 py-2 text-[13px] text-admin-danger shadow-lg">
          {error}
        </p>
      )}

      <section className="flex w-full flex-col gap-4 rounded-2xl border border-admin-border bg-admin-surface p-6 xl:w-[440px] xl:shrink-0">
        <div>
          <h2 className="text-lg font-semibold leading-6 text-text">Primary Categories</h2>
          <p className="mt-1 text-[13px] text-text-muted">
            Every article has exactly one. The editor, interests pickers, and publish validation
            read this list live.
          </p>
        </div>

        <ul className="flex flex-col">
          <li className="flex items-center border-b border-admin-border pb-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
            <span className="flex-1">Category</span>
            <span className="w-14 text-right">Posts</span>
            <span className="w-14 text-right">Topics</span>
            <span className="w-[120px] text-right">Actions</span>
          </li>
          {categories.map((category) => (
            <li key={category.slug} className="border-b border-admin-border py-2.5 last:border-0">
              {editing?.kind === "category" && editing.slug === category.slug ? (
                <span className="flex items-center gap-2">
                  <input
                    value={editLabel}
                    maxLength={60}
                    onChange={(event) => setEditLabel(event.target.value)}
                    className={`${inputClass} min-w-0 flex-1`}
                    aria-label="Category name"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void saveEdit()}
                    className="rounded-md bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-accent-contrast disabled:opacity-60"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="rounded-md border border-admin-border px-2.5 py-1.5 text-[11px] font-semibold text-text-muted"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPrimary(selectedPrimary === category.slug ? null : category.slug)
                    }
                    className={`min-w-0 flex-1 truncate text-left text-[13px] font-semibold ${
                      selectedPrimary === category.slug
                        ? "text-accent"
                        : category.isActive
                          ? "text-text hover:text-accent"
                          : "text-text-muted line-through hover:text-accent"
                    }`}
                    title="Show only this category's topics"
                  >
                    {category.label}
                  </button>
                  <span className="w-14 text-right text-[12px] text-text-muted">
                    {category.postCount}
                  </span>
                  <span className="w-14 text-right text-[12px] text-text-muted">
                    {category.topicCount}
                  </span>
                  <span className="flex w-[120px] justify-end gap-2 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing({ kind: "category", slug: category.slug });
                        setEditLabel(category.label);
                      }}
                      className="text-accent hover:text-accent-hover"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void call(`/api/admin/taxonomy/categories/${category.slug}`, "PATCH", {
                          isActive: !category.isActive,
                        })
                      }
                      className="text-text-muted hover:text-text"
                      title={category.isActive ? "Hide from pickers" : "Show in pickers"}
                    >
                      {category.isActive ? "Hide" : "Show"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void remove("category", category)}
                      className="text-admin-danger hover:opacity-80"
                    >
                      Delete
                    </button>
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>

        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (newCategory.trim().length < 2) return;
            void call("/api/admin/taxonomy/categories", "POST", { label: newCategory.trim() }).then(
              (ok) => ok && setNewCategory(""),
            );
          }}
        >
          <input
            value={newCategory}
            maxLength={60}
            onChange={(event) => setNewCategory(event.target.value)}
            placeholder="New category name…"
            className={`${inputClass} min-w-0 flex-1`}
          />
          <button
            type="submit"
            disabled={isBusy || newCategory.trim().length < 2}
            className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-60"
          >
            + Add
          </button>
        </form>
      </section>

      <section className="flex min-w-0 flex-1 flex-col gap-4 rounded-2xl border border-admin-border bg-admin-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold leading-6 text-text">
              Topic Tags{selectedPrimary ? ` — ${categoryLabel(selectedPrimary)}` : ""}
            </h2>
            <p className="mt-1 text-[13px] text-text-muted">
              What personalization matches against reader interests. Each topic belongs to one
              primary category.
            </p>
          </div>
          {selectedPrimary && (
            <button
              type="button"
              onClick={() => setSelectedPrimary(null)}
              className="rounded-lg border border-admin-border px-3 py-1.5 text-[12px] font-semibold text-text-muted hover:text-text"
            >
              Show all ({topics.length})
            </button>
          )}
        </div>

        <ul className="flex flex-col">
          <li className="flex items-center border-b border-admin-border pb-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
            <span className="flex-1">Topic</span>
            <span className="hidden w-[180px] sm:block">Category</span>
            <span className="w-14 text-right">Posts</span>
            <span className="w-[120px] text-right">Actions</span>
          </li>
          {visibleTopics.length === 0 && (
            <li className="py-6 text-center text-[13px] text-text-muted">No topics here yet.</li>
          )}
          {visibleTopics.map((topic) => (
            <li key={topic.slug} className="border-b border-admin-border py-2 last:border-0">
              {editing?.kind === "topic" && editing.slug === topic.slug ? (
                <span className="flex flex-wrap items-center gap-2">
                  <input
                    value={editLabel}
                    maxLength={60}
                    onChange={(event) => setEditLabel(event.target.value)}
                    className={`${inputClass} min-w-0 flex-1`}
                    aria-label="Topic name"
                  />
                  <select
                    value={editPrimary}
                    onChange={(event) => setEditPrimary(event.target.value)}
                    aria-label="Primary category"
                    className={inputClass}
                  >
                    {categories.map((category) => (
                      <option key={category.slug} value={category.slug}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void saveEdit()}
                    className="rounded-md bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-accent-contrast disabled:opacity-60"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="rounded-md border border-admin-border px-2.5 py-1.5 text-[11px] font-semibold text-text-muted"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <span
                    className={`min-w-0 flex-1 truncate text-[13px] ${
                      topic.isActive ? "text-text" : "text-text-muted line-through"
                    }`}
                  >
                    {topic.label}
                  </span>
                  <span className="hidden w-[180px] truncate text-[12px] text-text-muted sm:block">
                    {categoryLabel(topic.primary)}
                  </span>
                  <span className="w-14 text-right text-[12px] text-text-muted">{topic.postCount}</span>
                  <span className="flex w-[120px] justify-end gap-2 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing({ kind: "topic", slug: topic.slug });
                        setEditLabel(topic.label);
                        setEditPrimary(topic.primary);
                      }}
                      className="text-accent hover:text-accent-hover"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void call(`/api/admin/taxonomy/topics/${topic.slug}`, "PATCH", {
                          isActive: !topic.isActive,
                        })
                      }
                      className="text-text-muted hover:text-text"
                      title={topic.isActive ? "Hide from pickers" : "Show in pickers"}
                    >
                      {topic.isActive ? "Hide" : "Show"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void remove("topic", topic)}
                      className="text-admin-danger hover:opacity-80"
                    >
                      Delete
                    </button>
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>

        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const primary = selectedPrimary ?? categories[0]?.slug;
            if (!primary || newTopic.trim().length < 2) return;
            void call("/api/admin/taxonomy/topics", "POST", {
              label: newTopic.trim(),
              primary,
            }).then((ok) => ok && setNewTopic(""));
          }}
        >
          <input
            value={newTopic}
            maxLength={60}
            onChange={(event) => setNewTopic(event.target.value)}
            placeholder={
              selectedPrimary
                ? `New topic under ${categoryLabel(selectedPrimary)}…`
                : "New topic (select a category on the left first)…"
            }
            disabled={!selectedPrimary}
            className={`${inputClass} min-w-0 flex-1 disabled:opacity-50`}
          />
          <button
            type="submit"
            disabled={isBusy || !selectedPrimary || newTopic.trim().length < 2}
            className="rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-60"
          >
            + Add topic
          </button>
        </form>
      </section>
    </div>
  );
}
