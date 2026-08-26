import { describe, expect, it } from "vitest";
import { excerptFrom, extractImageUrls, extractPlainText, teaserFromContent } from "@/lib/tiptap-content";

const paragraph = (text: string) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});

const doc = (...blocks: object[]) => ({ type: "doc", content: blocks });

describe("teaserFromContent", () => {
  // The members-only paywall is this function. If the rest of the document
  // survives into the teaser, the lock is a curtain over text that is
  // already in the response — deleting one element in dev tools reveals it.
  it("does not carry later text into the teaser at all", () => {
    const content = doc(
      paragraph("The opening paragraph a locked reader is allowed to see."),
      paragraph("SECRET-LATER-TEXT that only members have paid for."),
      paragraph("More paid text."),
      paragraph("Even more."),
      paragraph("And the ending."),
    );

    const teaser = teaserFromContent(content, 60, 1);
    expect(JSON.stringify(teaser)).not.toContain("SECRET-LATER-TEXT");
  });

  it("stops at the block limit", () => {
    const content = doc(paragraph("a"), paragraph("b"), paragraph("c"), paragraph("d"), paragraph("e"));
    const teaser = teaserFromContent(content, 10_000, 2) as { content: unknown[] };
    expect(teaser.content).toHaveLength(2);
  });

  it("stops once enough characters have accumulated", () => {
    const content = doc(paragraph("x".repeat(500)), paragraph("second"), paragraph("third"));
    const teaser = teaserFromContent(content, 450, 4) as { content: unknown[] };
    expect(teaser.content).toHaveLength(1);
  });

  it("keeps whole blocks — never a half sentence", () => {
    const content = doc(paragraph("x".repeat(500)));
    const teaser = teaserFromContent(content, 450, 4);
    expect(extractPlainText(teaser)).toHaveLength(500);
  });

  it("returns an empty document for anything that is not a document", () => {
    expect(teaserFromContent(null)).toEqual({ type: "doc", content: [] });
    expect(teaserFromContent("nonsense")).toEqual({ type: "doc", content: [] });
    expect(teaserFromContent({ type: "paragraph" })).toEqual({ type: "doc", content: [] });
  });
});

describe("extractImageUrls", () => {
  it("finds images nested inside other nodes, not just at the top level", () => {
    const content = doc({
      type: "blockquote",
      content: [{ type: "image", attrs: { src: "https://example.com/deep.webp" } }],
    });
    expect(extractImageUrls(content)).toEqual(["https://example.com/deep.webp"]);
  });

  it("returns nothing for a document with no images", () => {
    expect(extractImageUrls(doc(paragraph("just words")))).toEqual([]);
  });
});

describe("excerptFrom", () => {
  it("collapses whitespace and truncates with an ellipsis, with no space left dangling", () => {
    const excerpt = excerptFrom(doc(paragraph("word ".repeat(100))), 20);
    expect(excerpt.endsWith("…")).toBe(true);
    // At most the limit plus the ellipsis, and the cut is trimmed first — so
    // "word word …" can never happen.
    expect(excerpt.length).toBeLessThanOrEqual(21);
    expect(excerpt.endsWith(" …")).toBe(false);
    expect(excerpt).toBe("word word word word…");
  });

  it("leaves short text unchanged and un-ellipsised", () => {
    expect(excerptFrom(doc(paragraph("Short.")), 200)).toBe("Short.");
  });
});
