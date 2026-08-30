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

// The server-side teaser for a members-only article: the first few
// top-level blocks only, so a locked reader's page can show a genuine
// opening while everything past it is never serialized to the client at
// all — the paywall isn't a curtain over hidden-but-present text, the rest
// of the document simply isn't in the response. Whole blocks only (no
// mid-paragraph cut); stops once ~450 chars of text have accumulated.
export function teaserFromContent(content: unknown, maxChars = 450, maxBlocks = 4): object {
  const typed = content as { type?: string; content?: unknown[] } | null;
  if (!typed || typed.type !== "doc" || !Array.isArray(typed.content)) {
    return EMPTY_DOC;
  }

  const kept: unknown[] = [];
  let chars = 0;
  for (const block of typed.content) {
    if (kept.length >= maxBlocks || chars >= maxChars) break;
    kept.push(block);
    chars += extractPlainText(block).length;
  }

  return { type: "doc", content: kept };
}

export function excerptFrom(content: unknown, maxLength = 200): string {
  const text = extractPlainText(content).replace(/\s+/g, " ").trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
}

// The article split into the zones automatic keywording weighs differently
// (src/lib/seo.ts): its headings, its opening, and everything after that. A
// phrase in a heading is a claim about what the section is about; the same
// phrase in the last paragraph usually is not.
export type ContentZones = { headings: string[]; lead: string; body: string };

export function extractZones(content: unknown, leadBlocks = 2): ContentZones {
  const typed = content as { type?: string; content?: unknown[] } | null;
  const headings: string[] = [];
  const lead: string[] = [];
  const body: string[] = [];

  if (!typed || !Array.isArray(typed.content)) {
    return { headings, lead: "", body: "" };
  }

  for (const block of typed.content) {
    const node = block as { type?: string } | null;
    const text = extractPlainText(block).trim();
    if (!text) continue;

    if (node?.type === "heading") {
      headings.push(text);
    } else if (lead.length < leadBlocks) {
      lead.push(text);
    } else {
      body.push(text);
    }
  }

  return { headings, lead: lead.join(" "), body: body.join(" ") };
}
