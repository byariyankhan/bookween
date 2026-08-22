"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Navbar } from "@/components/navigation/navbar";
import { Toast, useToast } from "@/components/ui/toast";
import { MAX_TITLE_LENGTH, MIN_TITLE_LENGTH } from "@/lib/article-title";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";
import { tiptapExtensions } from "@/lib/tiptap-content";
import { ArticleSettingsSidebar } from "./article-settings-sidebar";
import { CategoryField } from "./category-field";
import { CoverImageField } from "./cover-image-field";
import { EditorToolbar } from "./editor-toolbar";
import { KeywordsField } from "./keywords-field";
import { LanguageField } from "./language-field";

export type InitialArticleState = {
  title: string;
  subtitle: string;
  content: unknown;
  categoryTags: string[];
  keywords: string[];
  language: string | null;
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
  const [language, setLanguage] = useState(initial.language);
  const [coverImageUrl, setCoverImageUrl] = useState(initial.coverImageUrl);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [isPublishing, setIsPublishing] = useState(false);
  const { toast, showToast } = useToast();

  const imageInputRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Fields the debounced/manual save reads at fire time, kept current after
  // every render so a save triggered from a stale closure (the timer, a
  // keyboard shortcut) still sends the latest values.
  const latest = useRef({ title, subtitle, categoryTags, keywords, language, coverImageUrl });
  useEffect(() => {
    latest.current = { title, subtitle, categoryTags, keywords, language, coverImageUrl };
  });

  // The title field auto-grows to fit wrapped text (see the textarea below)
  // instead of scrolling off-screen — recalculated on every value change,
  // and once on mount so an existing multi-line title is sized correctly
  // before the user types anything.
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [title]);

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
      // Dropping an image file straight into the body inserts it at the
      // drop position — the toolbar button was the only way to insert an
      // image before this, and it's the natural expectation for a rich
      // text editor. `moved` is true for an internal drag (reordering
      // existing content), which ProseMirror should keep handling itself.
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const file = event.dataTransfer?.files?.[0];
        if (!file || !file.type.startsWith("image/")) return false;

        event.preventDefault();
        if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
          showToast(`Image is too large (max ${MAX_IMAGE_UPLOAD_LABEL})`);
          return true;
        }

        const coords = { left: event.clientX, top: event.clientY };
        const position = view.posAtCoords(coords)?.pos ?? view.state.selection.from;

        void (async () => {
          const formData = new FormData();
          formData.append("file", file);
          const response = await fetch("/api/upload/image", { method: "POST", body: formData });
          const body = (await response.json().catch(() => ({}))) as {
            url?: string;
            error?: string;
          };
          if (response.ok && body.url) {
            const node = view.state.schema.nodes.image.create({ src: body.url });
            view.dispatch(view.state.tr.insert(position, node));
          } else {
            showToast(body.error ?? "Couldn't upload image — try again.");
          }
        })();

        return true;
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
        language: latest.current.language,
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

    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      showToast(`Image is too large (max ${MAX_IMAGE_UPLOAD_LABEL})`);
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch("/api/upload/image", { method: "POST", body: formData });
    const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    if (response.ok && body.url) {
      editor.chain().focus().setImage({ src: body.url }).run();
    } else {
      showToast(body.error ?? "Couldn't upload image — try again.");
    }
  }

  function handleTitleKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    // The title is one logical line that wraps visually when it's too wide
    // for the box — Enter shouldn't insert a manual line break into it, so
    // move focus into the body instead of doing nothing silently.
    if (event.key === "Enter") {
      event.preventDefault();
      editor?.commands.focus("start");
    }
  }

  if (!editor) return null;

  const statusLabel =
    saveStatus === "saving" ? "Saving…" : saveStatus === "unsaved" ? "Unsaved" : "Saved";
  const statusDotClass = saveStatus === "saved" ? "bg-online" : "bg-text-faint";
  const titleLength = title.trim().length;
  const isTitleLengthValid = titleLength >= MIN_TITLE_LENGTH && titleLength <= MAX_TITLE_LENGTH;

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar hideMobileBottomNav />

      <div className="flex h-14 items-center justify-between px-4 sm:px-6 md:px-10">
        <div className="flex items-center gap-2 text-[13px] text-text-muted">
          <span>Draft</span>
          <span aria-hidden="true" className={`size-1.5 rounded-full ${statusDotClass}`} />
          <span>{statusLabel}</span>
        </div>
        <button
          type="button"
          onClick={handlePublish}
          disabled={isPublishing}
          className="btn-primary rounded-[18px] px-5 py-2 text-sm font-semibold text-text disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPublishing ? "Publishing…" : "Publish"}
        </button>
      </div>

      <div className="flex flex-col gap-6 pb-20 pt-4 md:flex-row md:justify-center md:gap-10 md:pb-0">
        <div className="w-full max-w-[720px] px-4 sm:px-6 md:px-10">
          <EditorToolbar editor={editor} onInsertImage={() => imageInputRef.current?.click()} />
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleInsertImage}
          />

          <textarea
            ref={titleRef}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              scheduleSave();
            }}
            onKeyDown={handleTitleKeyDown}
            placeholder="Title"
            rows={1}
            className="w-full resize-none overflow-hidden break-words bg-transparent text-[20px] font-bold leading-tight text-text outline-none placeholder:text-text/30 md:text-[26px]"
          />
          <p
            className={`mt-1 text-right text-[11px] ${
              titleLength > 0 && !isTitleLengthValid ? "text-error" : "text-text-muted"
            }`}
          >
            {titleLength}/{MAX_TITLE_LENGTH} characters (minimum {MIN_TITLE_LENGTH})
          </p>

          <div className="mt-4 flex flex-wrap gap-6">
            <CategoryField
              category={categoryTags[0] ?? null}
              onCategoryChange={(next) => {
                setCategoryTags([next]);
                scheduleSave();
              }}
            />
            <LanguageField
              language={language}
              onLanguageChange={(next) => {
                setLanguage(next);
                scheduleSave();
              }}
            />
          </div>

          <div className="mt-6 md:hidden">
            <CoverImageField
              coverImageUrl={coverImageUrl}
              onCoverImageChange={(url) => {
                setCoverImageUrl(url);
                scheduleSave();
              }}
              size="inline"
            />
          </div>

          <div className="mt-6 md:hidden">
            <KeywordsField
              keywords={keywords}
              onKeywordsChange={(next) => {
                setKeywords(next);
                scheduleSave();
              }}
            />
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
      <Toast message={toast} />
    </div>
  );
}
