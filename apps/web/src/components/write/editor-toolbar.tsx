"use client";

import type { Editor } from "@tiptap/react";
import type { ReactNode } from "react";
import { ImageIcon, LinkIcon } from "@/components/ui/icons";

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
      className={`inline-flex h-8 w-10 shrink-0 items-center justify-center rounded text-sm font-medium transition-colors ${
        isActive ? "bg-accent/[0.15] text-accent" : "text-text-muted hover:bg-white/[0.04]"
      }`}
    >
      {label}
    </button>
  );
}

function ToolbarDivider() {
  return <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-[#1E2837]" />;
}

export function EditorToolbar({
  editor,
  onInsertImage,
}: {
  editor: Editor;
  onInsertImage: () => void;
}) {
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
    <div className="mb-8 flex h-12 w-full max-w-[720px] items-center overflow-x-auto rounded-control bg-surface px-2">
      <ToolbarButton
        label="H1"
        ariaLabel="Heading 1"
        isActive={editor.isActive("heading", { level: 1 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
      />
      <ToolbarButton
        label="H2"
        ariaLabel="Heading 2"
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
      <ToolbarButton
        label={<span className="underline">U</span>}
        ariaLabel="Underline"
        isActive={editor.isActive("underline")}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      />
      <ToolbarButton
        label={<span className="line-through">S</span>}
        ariaLabel="Strikethrough"
        isActive={editor.isActive("strike")}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      />
      <ToolbarDivider />
      <ToolbarButton
        label="❝"
        ariaLabel="Blockquote"
        isActive={editor.isActive("blockquote")}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      />
      <ToolbarButton
        label="—"
        ariaLabel="Horizontal rule"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
      />
      <ToolbarDivider />
      <ToolbarButton
        label="•"
        ariaLabel="Bullet list"
        isActive={editor.isActive("bulletList")}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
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
      <ToolbarDivider />
      <ToolbarButton
        label={<ImageIcon className="size-4" aria-hidden="true" />}
        ariaLabel="Insert image"
        onClick={onInsertImage}
      />
      <ToolbarButton
        label={<LinkIcon className="size-4" aria-hidden="true" />}
        ariaLabel="Insert link"
        isActive={editor.isActive("link")}
        onClick={setLink}
      />
    </div>
  );
}
