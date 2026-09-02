import { describe, expect, it } from "vitest";
import {
  WRITER_PROFILE_TABS,
  resolveWriterProfileTab,
  writerProfileTabParam,
} from "./writer-profile-tabs";

describe("writerProfileTabParam", () => {
  it("slugs a multi-word tab", () => {
    expect(writerProfileTabParam("Member-only")).toBe("member-only");
  });

  it("round-trips every tab in the list", () => {
    // The two halves have to stay inverses: a link builds the param from a
    // tab, the route resolves it back. A tab renamed on one side only would
    // silently fall back to Articles.
    for (const tab of WRITER_PROFILE_TABS) {
      expect(resolveWriterProfileTab(writerProfileTabParam(tab))).toBe(tab);
    }
  });
});

describe("resolveWriterProfileTab", () => {
  it("defaults to Articles with no param", () => {
    expect(resolveWriterProfileTab(undefined)).toBe("Articles");
  });

  it("falls back to Articles rather than an empty screen", () => {
    expect(resolveWriterProfileTab("bookmarks")).toBe("Articles");
    expect(resolveWriterProfileTab("")).toBe("Articles");
  });

  it("is forgiving about case and surrounding space", () => {
    expect(resolveWriterProfileTab("  MEMBER-ONLY ")).toBe("Member-only");
  });
});
