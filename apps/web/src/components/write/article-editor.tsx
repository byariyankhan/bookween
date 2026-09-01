"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AnimatedBookLogo } from "@/components/navigation/animated-book-logo";
import { Toast, useToast } from "@/components/ui/toast";
import { ArrowLeftIcon, ImageIcon, LinkIcon } from "@/components/ui/icons";
import { MAX_TITLE_LENGTH, MIN_TITLE_LENGTH } from "@/lib/article-title";
import { publishIssues } from "@/lib/publish-validation";
import { MAX_IMAGE_UPLOAD_BYTES, MAX_IMAGE_UPLOAD_LABEL } from "@/lib/uploads";
import { extractImageUrls, extractPlainText, tiptapExtensions } from "@/lib/tiptap-content";
import { CategoryField } from "./category-field";
import { TopicTagsField } from "./topic-tags-field";
import { useTaxonomy } from "@/lib/use-taxonomy";
import { normalizeCategoryValue } from "./category-field";
import { CoverImageField } from "./cover-image-field";
import { ALT_PROMPT } from "@/lib/alt-text";
import { EditorToolbar } from "./editor-toolbar";
import { KeywordsField } from "./keywords-field";
import { LanguageField, normalizeLanguageValue } from "./language-field";
import { SeriesField, type SeriesPickerOption } from "./series-field";
import { VisibilityField } from "./visibility-field";

export type InitialArticleState = {
  title: string;
  subtitle: string;
  content: unknown;
  categoryTags: string[];
  topicTags: string[];
  keywords: string[];
  language: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  coverImageCredit: string | null;
  seriesId: string | null;
  visibility: "public" | "members";
  // Already live? Changes the wording from "Publish" to "Update", and lets
  // the dialog name the visibility the article currently has — which is
  // what makes "turn this public post into a member-only one" a thing a
  // writer can find rather than a thing they have to guess is possible.
  isPublished: boolean;
};

type SaveStatus = "saved" | "saving" | "unsaved";

export function ArticleEditor({
  postId,
  initial,
  seriesOptions: initialSeriesOptions = [],
  canPublishMembersOnly = false,
}: {
  postId: string;
  initial: InitialArticleState;
  // Whether the writer's membership is open. Member-only is offered but
  // disabled with the reason when it isn't, rather than hidden — a control
  // that vanishes reads as "this product can't do that".
  canPublishMembersOnly?: boolean;
  // The writer's existing series for the optional picker (server-fetched).
  seriesOptions?: SeriesPickerOption[];
}) {
  const router = useRouter();
  const taxonomy = useTaxonomy();
  const [title, setTitle] = useState(initial.title);
  // Subtitle is no longer writer-editable (the input was removed by design)
  // but existing posts' subtitles still round-trip through autosave.
  const [subtitle] = useState(initial.subtitle);
  const [categoryTags, setCategoryTags] = useState(initial.categoryTags);
  const [topicTags, setTopicTags] = useState(initial.topicTags);
  const [keywords, setKeywords] = useState(initial.keywords);
  const [language, setLanguage] = useState(normalizeLanguageValue(initial.language));
  const [coverImageUrl, setCoverImageUrl] = useState(initial.coverImageUrl);
  // Editable here as well as on 06.08. Publishing refuses a cover with no
  // alt text, and until the founder reported it the editor showed that
  // refusal with nowhere to answer it.
  const [coverImageAlt, setCoverImageAlt] = useState(initial.coverImageAlt);
  const [visibility, setVisibility] = useState(initial.visibility);
  const [coverImageCredit, setCoverImageCredit] = useState(initial.coverImageCredit);
  const [seriesId, setSeriesId] = useState(initial.seriesId);
  const [seriesOptions, setSeriesOptions] = useState(initialSeriesOptions);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  // Computed directly from the initial content prop rather than synced from
  // the live Tiptap editor via an effect — `useEditor`'s `immediatelyRender:
  // false` means `editor` doesn't exist on the first render at all, but
  // `initial.content` is already available synchronously, so there's a
  // correct starting value with no effect-driven sync needed. Checks for
  // images too, not just text, so re-opening a draft that's only an image
  // doesn't show the "Write your article here..." hint on top of it.
  // `onUpdate` below is what keeps this in sync as the user actually types.
  const [isBodyEmpty, setIsBodyEmpty] = useState(
    () =>
      extractPlainText(initial.content).trim().length === 0 &&
      extractImageUrls(initial.content).length === 0,
  );
  const [isPublishing, setIsPublishing] = useState(false);
  const { toast, showToast } = useToast();

  const imageInputRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Fields the debounced/manual save reads at fire time, kept current after
  // every render so a save triggered from a stale closure (the timer, a
  // keyboard shortcut) still sends the latest values.
  const latest = useRef({ title, subtitle, categoryTags, topicTags, keywords, language, coverImageUrl, coverImageCredit, coverImageAlt, seriesId, visibility });
  useEffect(() => {
    latest.current = { title, subtitle, categoryTags, topicTags, keywords, language, coverImageUrl, coverImageCredit, coverImageAlt, seriesId, visibility };
  }, [title, subtitle, categoryTags, topicTags, keywords, language, coverImageUrl, coverImageCredit, coverImageAlt, seriesId, visibility]);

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
    onUpdate: ({ editor: nextEditor }) => {
      setIsBodyEmpty(nextEditor.isEmpty);
      scheduleSave();
    },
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
          formData.append("kind", "article-image");
          formData.append("articleId", postId);
          formData.append("title", title);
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
        topicTags: latest.current.topicTags,
        keywords: latest.current.keywords,
        language: latest.current.language,
        coverImageUrl: latest.current.coverImageUrl,
        coverImageCredit: latest.current.coverImageCredit,
        coverImageAlt: latest.current.coverImageAlt,
        seriesId: latest.current.seriesId,
        visibility: latest.current.visibility,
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

  // Publishing is a place now, not a dialog (06.02 -> 06.03). The button
  // flushes the draft first so Publish Settings reads what is on screen
  // rather than the last autosave, then hands over.
  //
  // What this replaced: an inline visibility menu, and a `window.alert`
  // carrying whichever validation rule happened to fail first. 06.12 wants
  // every reason at once, each linked to the screen that fixes it, which
  // an alert cannot do.
  async function handlePublish() {
    if (!editor || isPublishing) return;
    setIsPublishing(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    await save();
    router.push(`/write/${postId}/publish`);
  }

  function onPublishClick() {
    void handlePublish();
  }

  // 269:1066's Preview Article, beside Publish in the sidebar. It flushes
  // the draft first for the same reason Publish does: a preview rendered
  // from the last autosave is a preview of an older article.
  async function handlePreview() {
    if (!editor || isPublishing) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    await save();
    router.push(`/write/${postId}/preview`);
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
    formData.append("kind", "article-image");
    formData.append("articleId", postId);
    formData.append("title", title);
    const response = await fetch("/api/upload/image", { method: "POST", body: formData });
    const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    if (response.ok && body.url) {
      // Asked here because this is the moment the writer knows what the
      // image shows. Skippable — an interruption that cannot be dismissed
      // would just teach people to type a full stop — and fixable later
      // from the toolbar's ALT button.
      const alt = window.prompt(ALT_PROMPT, "");
      editor
        .chain()
        .focus()
        .setImage({ src: body.url, alt: alt?.trim() || undefined })
        .run();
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
  // 269:1066 draws a validation card in the sidebar. It reads the SAME
  // rule set the publish endpoint enforces (lib/publish-validation), so
  // the sidebar cannot report ready for an article the server will refuse.
  const openIssues = publishIssues({
    title,
    primaryCategory: normalizeCategoryValue(categoryTags[0] ?? null),
    topicTags,
    language,
    coverImageUrl,
    coverImageAlt,
  });

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas">
      <header className="flex h-14 items-center border-b border-border px-4 md:hidden">
        <div className="flex items-center gap-0 text-lg font-semibold text-text">
          <AnimatedBookLogo className="mr-1 h-8 w-10" />
          <span className="lowercase">bookween</span>
        </div>
      </header>

      {/* Desktop editor chrome per the desktop-write-editor frame
          (269:1066): a minimal 72px bar — the brand (a link home, the
          writer's way out) and, on the right, the live save-status pill and
          Publish. The full site navbar deliberately doesn't render here;
          the frame gives the editor its own focused chrome. */}
      <div className="hidden h-[72px] items-center justify-between border-b border-border px-10 md:flex">
        <Link
          href="/"
          className="flex items-center gap-0 text-xl font-bold text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <AnimatedBookLogo className="mr-1 h-9 w-11" />
          <span>Bookween</span>
        </Link>
        {/* The frame draws no chrome on the right at all: at that width the
            status sits under the brand line, above the title, and Publish
            lives in the sidebar. Below 1440 there is no sidebar, so this
            bar keeps both. */}
        <div className="flex items-center gap-3 wide:hidden">
          <span className="flex items-center gap-2 rounded-pill border border-border bg-message-input px-3 py-2 text-sm font-medium text-text-muted">
            <span>Draft</span>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${statusDotClass}`} />
            <span>{statusLabel}</span>
          </span>
          <button
            type="button"
            onClick={onPublishClick}
            disabled={isPublishing}
            className="btn-primary rounded-pill px-6 py-2 text-sm font-semibold text-text disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPublishing ? "Publishing…" : initial.isPublished ? "Update" : "Publish"}
          </button>
        </div>
      </div>

      <div className="flex h-12 items-center justify-between border-b border-border px-5 md:hidden">
        <div className="flex items-center gap-3 text-[13px] text-text-muted">
          <button
            type="button"
            aria-label="Back to previous page"
            onClick={() => router.back()}
            className="flex size-7 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeftIcon className="size-5" aria-hidden="true" />
          </button>
          <span>Draft</span>
          <span aria-hidden="true" className={`size-1.5 rounded-full ${statusDotClass}`} />
          <span>{statusLabel}</span>
        </div>
        <button
          type="button"
          onClick={onPublishClick}
          disabled={isPublishing}
          className="btn-primary h-7 rounded-pill px-4 text-xs font-semibold text-text disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPublishing ? "Publishing..." : initial.isPublished ? "Update" : "Publish"}
        </button>
      </div>

      <div className="flex flex-col pb-20 pt-6 md:items-center md:pb-12 md:pt-12">
        {/* One tree, two arrangements. 269:1066 sets a 1040 writing canvas
            beside a 520 Publish Settings sidebar; the phone frames stack
            title -> metadata -> cover -> body, which is this grid's own
            source order. So the settings panel is the SAME node at both
            widths, moved by explicit grid placement rather than rendered
            twice — the split-tree pattern this project spent a pass
            deleting. `wide` (1440) is where 1040 + 40 + 520 first fits
            with a gutter; below it the editor stays one column. */}
        <div className="w-full px-5 sm:px-6 md:max-w-[848px] md:px-6 wide:grid wide:max-w-[1664px] wide:grid-cols-[minmax(0,1fr)_520px] wide:grid-rows-[auto_1fr] wide:items-start wide:gap-x-10 wide:px-8">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleInsertImage}
          />

          <div className="wide:col-start-1 wide:row-start-1">
          <p className="mb-4 hidden items-center gap-2 text-[13px] text-text-muted wide:flex">
            <span>Draft</span>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${statusDotClass}`} />
            <span>{statusLabel}</span>
          </p>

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
            className="w-full resize-none overflow-hidden break-words bg-transparent text-[24px] font-bold leading-7 text-text outline-none placeholder:text-text/30 md:text-[44px] md:leading-[56px]"
          />
          <p
            className={`mt-1 hidden text-right text-[11px] md:block ${
              titleLength > 0 && !isTitleLengthValid ? "text-error" : "text-text-muted"
            }`}
          >
            {titleLength}/{MAX_TITLE_LENGTH} characters (minimum {MIN_TITLE_LENGTH})
          </p>
          <hr className="mt-2 hidden border-border md:block" />
          </div>

          <aside className="wide:sticky wide:top-8 wide:z-20 wide:col-start-2 wide:row-span-2 wide:row-start-1 wide:rounded-card wide:border wide:border-border wide:bg-card wide:p-[30px]">
            <div className="hidden wide:block">
              <h2 className="text-[20px] font-bold text-text">Publish Settings</h2>
              <p className="mt-1 text-[13px] leading-5 text-text-muted">
                Everything needed to publish this article.
              </p>
            </div>

          {/* A fixed two-column GRID at every width below wide — not the
              wrapping flex row this used to be. In that row each field was
              sized to its own label, so picking a category resized that
              field and shifted Language and Series sideways, taking their
              open menus with them; and Language, landing third on the
              first line at x=233, opened its 224px menu 67px off the right
              edge of a 390px screen (both measured). A grid cell never
              moves, so a menu opens in the same place every time.

              The founder's order: Category and Topics sit side by side.
              `order-*` places them that way in the grid WITHOUT touching
              DOM order, so the wide sidebar — which is `block`, where
              `order` does not apply — keeps 269:1066's own field order. */}
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-5 md:mt-6 wide:mt-5 wide:block">
            {/* 269:1066's Visibility row — a real chooser, not a link out.
                It writes the same `visibility` field the publish screen
                does, through the same draft endpoint, so the two cannot
                disagree; publish still re-checks that membership is open
                before a member-only article goes live. */}
            <div className="order-1">
              <VisibilityField
                visibility={visibility}
                canPublishMembersOnly={canPublishMembersOnly}
                onVisibilityChange={(next) => {
                  setVisibility(next);
                  scheduleSave();
                }}
              />
            </div>
            <div className="order-3">
              <CategoryField
              category={categoryTags[0] ?? null}
              onCategoryChange={(next) => {
                setCategoryTags([next]);
                // Topics belong to the category — switching primaries drops
                // any picked topic that no longer fits (server re-enforces).
                setTopicTags((current) =>
                  current.filter((slug) =>
                    taxonomy.topics.some((tag) => tag.slug === slug && tag.primary === next),
                  ),
                );
                scheduleSave();
              }}
              />
            </div>
            {/* Second column: its cell starts past the column's midpoint,
                and every menu here is wider than half the column, so a
                left-aligned menu would run off the right edge of a phone.
                Right-aligned, the menu's right edge is the cell's — which
                IS the column's right edge. */}
            <div className="order-2">
              <LanguageField
              language={language}
              onLanguageChange={(next) => {
                setLanguage(next);
                scheduleSave();
              }}
              />
            </div>
            <div className="order-5 col-span-2">
              <SeriesField
              seriesId={seriesId}
              options={seriesOptions}
              onChange={(next) => {
                setSeriesId(next);
                scheduleSave();
              }}
              onOptionsChange={setSeriesOptions}
              />
            </div>
            {/* Topics aren't in the frame's metadata block, but they're what
                the Reach Engine matches against reader interests — dropping
                the picker would silently untag every new desktop article.
                Deliberate addition; the founder's call is that it sits
                beside Category, so it is the row's second column. */}
            <div className="order-4 wide:mt-5">
              <TopicTagsField
                primaryCategory={normalizeCategoryValue(categoryTags[0] ?? null)}
                topicTags={topicTags}
                onTopicTagsChange={(next) => {
                  setTopicTags(next);
                  scheduleSave();
                }}
              />
            </div>
            <div className="order-6 col-span-2 wide:mt-5">
              <KeywordsField
                keywords={keywords}
                onKeywordsChange={(next) => {
                  setKeywords(next);
                  scheduleSave();
                }}
              />
            </div>
          </div>

          <div className="mt-5 md:mt-6">
            <CoverImageField
              articleId={postId}
              title={title}
              coverImageUrl={coverImageUrl}
              coverImageCredit={coverImageCredit}
              coverImageAlt={coverImageAlt}
              onCoverImageChange={(url) => {
                setCoverImageUrl(url);
                if (!url) setCoverImageCredit(null);
                scheduleSave();
              }}
              onCoverImageCreditChange={(credit) => {
                setCoverImageCredit(credit);
                scheduleSave();
              }}
              onCoverImageAltChange={(alt) => {
                setCoverImageAlt(alt);
                scheduleSave();
              }}
              size="inline"
            />
          </div>

            <div
              className={`mt-6 hidden rounded-card border px-4 py-3 text-[13px] leading-5 wide:block ${
                openIssues.length === 0
                  ? "border-accent/40 bg-accent/10 text-accent-soft"
                  : "border-error/40 bg-error/10 text-error"
              }`}
            >
              {openIssues.length === 0
                ? "All required publishing fields are complete."
                : `Still needed before publishing: ${openIssues.map((issue) => issue.title).join(" · ")}`}
            </div>

            <div className="mt-5 hidden gap-5 wide:flex">
              <button
                type="button"
                onClick={() => void handlePreview()}
                disabled={isPublishing}
                className="flex h-[38px] flex-1 items-center justify-center rounded-pill border border-border bg-surface text-sm font-semibold text-text transition-colors hover:border-text-muted/40 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Preview Article
              </button>
              <button
                type="button"
                onClick={onPublishClick}
                disabled={isPublishing}
                className="btn-primary h-[38px] flex-1 rounded-pill text-sm font-semibold text-text disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPublishing ? "Publishing…" : initial.isPublished ? "Update" : "Publish"}
              </button>
            </div>
          </aside>

          <div className="wide:col-start-1 wide:row-start-2">
          <p className="mt-6 hidden text-xs font-semibold uppercase tracking-wide text-text-muted md:block">
            Body
          </p>
          <div className="relative mt-6 md:mt-3">
            {isBodyEmpty && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 text-[16px] leading-[1.8] text-text-muted"
              >
                Write your article here...
              </span>
            )}
            <EditorContent editor={editor} />
          </div>

          <div className="sticky bottom-4 z-10 mt-8 hidden md:block">
            <DesktopEditorDock editor={editor} onInsertImage={() => imageInputRef.current?.click()} />
          </div>
          </div>
        </div>
      </div>
      <div className="md:hidden">
        <EditorToolbar
          editor={editor}
          onInsertImage={() => imageInputRef.current?.click()}
          onNoImageSelected={() => showToast("Select an image in the article first, then press ALT.")}
        />
      </div>

      <Toast message={toast} />
    </div>
  );
}

// The frame's docked desktop toolbar (269:1081): five boxed controls
// (H1 H2 B I U), then quote/bullet/code as text glyphs, then Add Image and
// Add Link — separated groups, floating at the bottom of the editor column.
// Deliberately the frame's trimmed set: strikethrough, ordered list, and
// horizontal rule left the desktop toolbar with this redesign (markdown
// shortcuts and existing content keep working); mobile keeps the full
// EditorToolbar. Text labels follow the project's established toolbar
// language (EditorToolbar) — the frame's lucide glyphs map 1:1.
function DockButton({
  label,
  ariaLabel,
  isActive,
  boxed = false,
  onClick,
}: {
  label: ReactNode;
  ariaLabel: string;
  isActive?: boolean;
  boxed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={isActive}
      onClick={onClick}
      className={
        boxed
          ? `flex size-9 items-center justify-center rounded-control border text-sm font-semibold transition-colors ${
              isActive
                ? "border-accent bg-accent/10 text-accent"
                : "border-border bg-surface text-text hover:border-text-muted/40"
            }`
          : `flex size-9 items-center justify-center rounded-sm text-sm font-medium transition-colors ${
              isActive ? "bg-accent/10 text-accent" : "text-text hover:bg-surface"
            }`
      }
    >
      {label}
    </button>
  );
}

function DesktopEditorDock({ editor, onInsertImage }: { editor: Editor; onInsertImage: () => void }) {
  function setLink() {
    const previousUrl = (editor.getAttributes("link").href as string | undefined) ?? "";
    const url = window.prompt("Link URL", previousUrl || "https://");
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  }

  return (
    <div className="flex w-full items-center gap-3 rounded-card border border-border bg-message-input p-3 shadow-[0_10px_28px_rgb(0_0_0/0.35)]">
      {/* H2/H3, not H1/H2 — the article title is the page's only <h1>. */}
      <DockButton boxed label="H2" ariaLabel="Heading" isActive={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} />
      <DockButton boxed label="H3" ariaLabel="Subheading" isActive={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} />
      <DockButton boxed label={<span className="font-bold">B</span>} ariaLabel="Bold" isActive={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} />
      <DockButton boxed label={<span className="italic">I</span>} ariaLabel="Italic" isActive={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} />
      <DockButton boxed label={<span className="underline">U</span>} ariaLabel="Underline" isActive={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()} />
      <span aria-hidden="true" className="h-5 w-px shrink-0 bg-border" />
      <DockButton label="❝" ariaLabel="Blockquote" isActive={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
      <DockButton label="•" ariaLabel="Bullet list" isActive={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} />
      <DockButton label="<>" ariaLabel="Code block" isActive={editor.isActive("codeBlock")} onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
      <span aria-hidden="true" className="h-5 w-px shrink-0 bg-border" />
      <DockButton label={<ImageIcon className="size-[18px]" aria-hidden="true" />} ariaLabel="Insert image" onClick={onInsertImage} />
      <DockButton label={<LinkIcon className="size-[18px]" aria-hidden="true" />} ariaLabel="Insert link" isActive={editor.isActive("link")} onClick={setLink} />
    </div>
  );
}
