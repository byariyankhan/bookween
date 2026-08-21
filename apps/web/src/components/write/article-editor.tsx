"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Navbar } from "@/components/navigation/navbar";
import { tiptapExtensions } from "@/lib/tiptap-content";
import { ArticleSettingsSidebar } from "./article-settings-sidebar";
import { EditorToolbar } from "./editor-toolbar";

const MAX_CATEGORY_TAGS = 5;

export type InitialArticleState = {
  title: string;
  subtitle: string;
  content: unknown;
  categoryTags: string[];
  keywords: string[];
  coverImageUrl: string | null;
};

type SaveStatus = "saved" | "saving" | "unsaved";

export function ArticleEditor({
  postId,
  initial,
}: {
  postId: string;
  initial: InitialArticleState;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [subtitle, setSubtitle] = useState(initial.subtitle);
  const [categoryTags, setCategoryTags] = useState(initial.categoryTags);
  const [keywords, setKeywords] = useState(initial.keywords);
  const [coverImageUrl, setCoverImageUrl] = useState(initial.coverImageUrl);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [isPublishing, setIsPublishing] = useState(false);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [categoryInput, setCategoryInput] = useState("");

  const imageInputRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Fields the debounced/manual save reads at fire time, kept current after
  // every render so a save triggered from a stale closure (the timer, a
  // keyboard shortcut) still sends the latest values.
  const latest = useRef({ title, subtitle, categoryTags, keywords, coverImageUrl });
  useEffect(() => {
    latest.current = { title, subtitle, categoryTags, keywords, coverImageUrl };
  });

  const editor = useEditor({
    extensions: tiptapExtensions,
    content: initial.content as object,
    immediatelyRender: false,
    onUpdate: () => scheduleSave(),
    editorProps: {
      attributes: {
        class:
          "prose-editor min-h-[240px] text-[16px] leading-[1.8] text-body focus:outline-none",
      },
    },
  });

  const save = useCallback(async () => {
    if (!editor) return;
    setSaveStatus("saving");
    await fetch(`/api/articles/${postId}/draft`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: latest.current.title,
        subtitle: latest.current.subtitle,
        content: editor.getJSON(),
        categoryTags: latest.current.categoryTags,
        keywords: latest.current.keywords,
        coverImageUrl: latest.current.coverImageUrl,
      }),
    }).catch(() => {});
    setSaveStatus("saved");
  }, [editor, postId]);

  const scheduleSave = useCallback(() => {
    setSaveStatus("unsaved");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void save(), 2000);
  }, [save]);

  function saveNow() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    void save();
  }

  async function handlePublish() {
    if (!editor || isPublishing) return;
    setIsPublishing(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    await save();

    const response = await fetch(`/api/articles/${postId}/publish`, { method: "POST" });
    const body = (await response.json().catch(() => ({}))) as {
      slug?: string;
      error?: string;
    };
    setIsPublishing(false);

    if (response.ok && body.slug) {
      router.push(`/article/${body.slug}`);
      return;
    }

    window.alert(body.error ?? "Couldn't publish — try again.");
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const isMeta = event.metaKey || event.ctrlKey;
      if (!isMeta) return;

      if (event.key === "s") {
        event.preventDefault();
        saveNow();
      } else if (event.key === "Enter") {
        event.preventDefault();
        void handlePublish();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- saveNow/handlePublish close over current state via `latest`/editor, re-binding every render is unnecessary churn
  }, [editor]);

  async function handleInsertImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !editor) return;

    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch("/api/upload/image", { method: "POST", body: formData });
    const body = (await response.json().catch(() => ({}))) as { url?: string };
    if (response.ok && body.url) {
      editor.chain().focus().setImage({ src: body.url }).run();
    }
  }

  function addCategoryTag() {
    const value = categoryInput.trim();
    setCategoryInput("");
    setIsAddingCategory(false);
    if (!value || categoryTags.includes(value) || categoryTags.length >= MAX_CATEGORY_TAGS) return;
    setCategoryTags((tags) => [...tags, value]);
    scheduleSave();
  }

  if (!editor) return null;

  const statusLabel =
    saveStatus === "saving" ? "Saving…" : saveStatus === "unsaved" ? "Unsaved" : "Saved";
  const statusDotClass = saveStatus === "saved" ? "bg-online" : "bg-text-faint";

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />

      <div className="flex h-14 items-center justify-between px-10">
        <div className="flex items-center gap-2 text-[13px] text-text-muted">
          <span>Draft</span>
          <span aria-hidden="true" className={`size-1.5 rounded-full ${statusDotClass}`} />
          <span>{statusLabel}</span>
        </div>
        <button
          type="button"
          onClick={handlePublish}
          disabled={isPublishing}
          className="rounded-[18px] bg-accent px-5 py-2 text-sm font-semibold text-text transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPublishing ? "Publishing…" : "Publish"}
        </button>
      </div>

      <div className="flex justify-center gap-10 pt-4">
        <div className="w-full max-w-[720px] px-10">
          <EditorToolbar editor={editor} onInsertImage={() => imageInputRef.current?.click()} />
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            className="hidden"
            onChange={handleInsertImage}
          />

          <input
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              scheduleSave();
            }}
            placeholder="Title"
            className="w-full bg-transparent text-[36px] font-bold text-text outline-none placeholder:text-text/30"
          />
          <input
            value={subtitle}
            onChange={(event) => {
              setSubtitle(event.target.value);
              scheduleSave();
            }}
            placeholder="Tell your story..."
            className="mt-2 w-full bg-transparent text-lg text-text-muted outline-none placeholder:text-text-muted"
          />

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {categoryTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 rounded-[14px] bg-accent/[0.12] px-3 py-1.5 text-xs font-medium text-accent"
              >
                {tag}
                <button
                  type="button"
                  aria-label={`Remove ${tag}`}
                  onClick={() => {
                    setCategoryTags((tags) => tags.filter((item) => item !== tag));
                    scheduleSave();
                  }}
                  className="text-accent/70 hover:text-[#DC3C3C]"
                >
                  ×
                </button>
              </span>
            ))}
            {isAddingCategory ? (
              <input
                autoFocus
                value={categoryInput}
                onChange={(event) => setCategoryInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addCategoryTag();
                  } else if (event.key === "Escape") {
                    setIsAddingCategory(false);
                    setCategoryInput("");
                  }
                }}
                onBlur={addCategoryTag}
                placeholder="Category"
                className="h-7 w-24 rounded-[14px] bg-white/[0.04] px-2.5 text-xs text-text outline-none"
              />
            ) : (
              categoryTags.length < MAX_CATEGORY_TAGS && (
                <button
                  type="button"
                  aria-label="Add category"
                  onClick={() => setIsAddingCategory(true)}
                  className="flex size-7 items-center justify-center rounded-full bg-white/[0.04] text-text-muted transition-colors hover:text-text"
                >
                  +
                </button>
              )
            )}
          </div>

          <div className="mt-6">
            <EditorContent editor={editor} />
          </div>
        </div>

        <ArticleSettingsSidebar
          coverImageUrl={coverImageUrl}
          onCoverImageChange={(url) => {
            setCoverImageUrl(url);
            scheduleSave();
          }}
          keywords={keywords}
          onKeywordsChange={(next) => {
            setKeywords(next);
            scheduleSave();
          }}
        />
      </div>
    </div>
  );
}
