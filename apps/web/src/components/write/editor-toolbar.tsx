"use client";

import type { Editor } from "@tiptap/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { ImageIcon, LinkIcon } from "@/components/ui/icons";
import { ALT_PROMPT } from "@/lib/alt-text";

function ToolbarButton({
  label,
  ariaLabel,
  isActive,
  onClick,
}: {
  label: ReactNode;
  ariaLabel: string;
  isActive?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={isActive}
      onClick={onClick}
      className={`inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-control text-sm font-medium transition-colors ${
        isActive ? "bg-accent/[0.15] text-accent" : "text-text-muted hover:bg-white/[0.04]"
      }`}
    >
      {label}
    </button>
  );
}

function ToolbarDivider() {
  return <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-border" />;
}

export function EditorToolbar({
  editor,
  onInsertImage,
  onNoImageSelected,
}: {
  editor: Editor;
  onInsertImage: () => void;
  onNoImageSelected: () => void;
}) {
  const [showMore, setShowMore] = useState(false);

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

  // Alt text, in the same shape the link control already uses. An image
  // with no description is invisible to a blind reader — the article simply
  // has a hole in it where a paragraph of meaning was. It is also what a
  // search engine reads an image by.
  //
  // Editable after the fact, not only at insert: writers add images while
  // drafting and describe them when the piece settles, and an image dropped
  // into the body never passed through the insert prompt at all.
  function setAlt() {
    if (!editor.isActive("image")) {
      onNoImageSelected();
      return;
    }
    const current = (editor.getAttributes("image").alt as string | undefined) ?? "";
    const alt = window.prompt(ALT_PROMPT, current);
    if (alt === null) return;
    editor.chain().focus().updateAttributes("image", { alt: alt.trim() || null }).run();
  }

  return (
    <div className="fixed inset-x-3 bottom-0 z-nav flex min-h-11 flex-wrap items-center gap-0.5 rounded-t-card border border-b-0 border-border bg-surface px-1.5 shadow-[0_-10px_24px_rgb(0_0_0/0.2)] md:relative md:inset-auto md:z-auto md:mb-8 md:h-12 md:flex-nowrap md:w-full md:max-w-[720px] md:rounded-control md:border-0 md:bg-surface md:px-2 md:shadow-none">
      {/* The body starts at H2, not H1. The article's TITLE is the page's
          <h1> — a heading inside the body set to level 1 puts a second <h1>
          in the document, which is wrong for document structure, wrong for a
          screen reader walking the outline, and wrong for search. Old
          articles that already contain an h1 still render; the toolbar just
          stops making new ones. */}
      <ToolbarButton
        label="H2"
        ariaLabel="Heading"
        isActive={editor.isActive("heading", { level: 2 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      />
      <ToolbarDivider />
      <ToolbarButton
        label={<span className="font-bold">B</span>}
        ariaLabel="Bold"
        isActive={editor.isActive("bold")}
        onClick={() => editor.chain().focus().toggleBold().run()}
      />
      <ToolbarButton
        label={<span className="italic">I</span>}
        ariaLabel="Italic"
        isActive={editor.isActive("italic")}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      />
      <ToolbarDivider />
      <ToolbarButton
        label="❝"
        ariaLabel="Blockquote"
        isActive={editor.isActive("blockquote")}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      />
      <ToolbarButton
        label="•"
        ariaLabel="Bullet list"
        isActive={editor.isActive("bulletList")}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      />
      <ToolbarDivider />
      <ToolbarButton
        label={<LinkIcon className="size-4" aria-hidden="true" />}
        ariaLabel="Insert link"
        isActive={editor.isActive("link")}
        onClick={setLink}
      />
      <ToolbarButton
        label={<ImageIcon className="size-4" aria-hidden="true" />}
        ariaLabel="Insert image"
        onClick={onInsertImage}
      />

      {/* The rest. A phone fits about eight of these; there were FOURTEEN in
          a horizontally scrolling strip, so half the toolbar sat off the
          right edge behind a scroll most people never discover. The common
          ones stay out; these open on demand, and a desktop — which has the
          room — simply shows them all. */}
      <span
        className={`items-center gap-0.5 ${showMore ? "flex" : "hidden"} md:flex`}
      >
        <ToolbarDivider />
        <ToolbarButton
          label="H3"
          ariaLabel="Subheading"
          isActive={editor.isActive("heading", { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        />
        <ToolbarButton
          label={<span className="line-through">S</span>}
          ariaLabel="Strikethrough"
          isActive={editor.isActive("strike")}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        />
        <ToolbarButton
          label="1."
          ariaLabel="Ordered list"
          isActive={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        />
        <ToolbarButton
          label="</>"
          ariaLabel="Code block"
          isActive={editor.isActive("codeBlock")}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        />
        <ToolbarButton
          label="—"
          ariaLabel="Horizontal rule"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        />
        <ToolbarButton
          label="ALT"
          ariaLabel="Describe the selected image"
          isActive={editor.isActive("image")}
          onClick={setAlt}
        />
      </span>

      <button
        type="button"
        aria-label={showMore ? "Fewer formatting options" : "More formatting options"}
        aria-expanded={showMore}
        onClick={() => setShowMore((current) => !current)}
        className="ml-auto inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-control text-lg leading-none text-text-muted transition-colors hover:bg-white/[0.04] md:hidden"
      >
        {showMore ? "\u2212" : "+"}
      </button>
    </div>
  );
}
