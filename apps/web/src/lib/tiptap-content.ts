import Image from "@tiptap/extension-image";
import StarterKit from "@tiptap/starter-kit";

// Shared between the editor (client) and server-side HTML rendering
// (generateHTML in the article view / excerpt generation) so the two never
// drift out of sync on which node/mark types the content schema supports.
// Placeholder is intentionally excluded — it's an editing-time-only plugin
// that adds no node/mark types, so it has nothing to do with serialization.
//
// Tiptap v3's StarterKit already bundles Link and Underline (configurable,
// not separate extensions to install) — registering `@tiptap/extension-link`
// / `@tiptap/extension-underline` again on top of it, as an earlier version
// of this file did, produced two competing registrations of the same mark
// and a `Duplicate extension names found: ['link', 'underline']` warning.
export const tiptapExtensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  Image,
];

const EMPTY_DOC = { type: "doc", content: [] };

export function emptyTiptapDoc() {
  return EMPTY_DOC;
}

export function extractPlainText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const typed = node as { type?: string; text?: string; content?: unknown[] };

  if (typed.type === "text" && typeof typed.text === "string") {
    return typed.text;
  }

  if (Array.isArray(typed.content)) {
    return typed.content.map(extractPlainText).filter(Boolean).join(" ");
  }

  return "";
}

export function extractImageUrls(node: unknown): string[] {
  if (!node || typeof node !== "object") return [];
  const typed = node as { type?: string; attrs?: { src?: unknown }; content?: unknown[] };

  const own =
    typed.type === "image" && typeof typed.attrs?.src === "string" ? [typed.attrs.src] : [];
  const nested = Array.isArray(typed.content) ? typed.content.flatMap(extractImageUrls) : [];

  return [...own, ...nested];
}

export function excerptFrom(content: unknown, maxLength = 200): string {
  const text = extractPlainText(content).replace(/\s+/g, " ").trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
}
