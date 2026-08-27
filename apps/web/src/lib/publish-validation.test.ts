import { describe, expect, it } from "vitest";
import { MIN_TITLE_LENGTH } from "@/lib/article-title";
import { publishIssues, type PublishCandidate } from "@/lib/publish-validation";

const ready: PublishCandidate = {
  title: "x".repeat(MIN_TITLE_LENGTH),
  primaryCategory: "literature",
  topicTags: ["writing"],
  language: "english",
  coverImageUrl: null,
  coverImageAlt: null,
};

describe("publishIssues", () => {
  it("passes an article that has everything", () => {
    expect(publishIssues(ready)).toEqual([]);
  });

  it("blocks a short title and says the real count", () => {
    const issues = publishIssues({ ...ready, title: "short" });
    expect(issues).toHaveLength(1);
    expect(issues[0].step).toBe("editor");
    expect(issues[0].detail).toContain("currently 5");
  });

  it("blocks an article with no topics (06.12)", () => {
    const issues = publishIssues({ ...ready, topicTags: [] });
    expect(issues.map((issue) => issue.step)).toEqual(["topics"]);
  });

  // The cover rule is conditional both ways — this is the pair that would
  // otherwise turn into "every article without a cover cannot publish".
  it("asks for alt text only when there is a cover", () => {
    expect(publishIssues({ ...ready, coverImageUrl: null, coverImageAlt: null })).toEqual([]);
    expect(
      publishIssues({ ...ready, coverImageUrl: "https://example.com/a.webp", coverImageAlt: null }).map(
        (issue) => issue.step,
      ),
    ).toEqual(["cover"]);
    expect(
      publishIssues({
        ...ready,
        coverImageUrl: "https://example.com/a.webp",
        coverImageAlt: "A desk lamp lighting an open book",
      }),
    ).toEqual([]);
  });

  it("whitespace is not alt text", () => {
    const issues = publishIssues({
      ...ready,
      coverImageUrl: "https://example.com/a.webp",
      coverImageAlt: "   ",
    });
    expect(issues.map((issue) => issue.step)).toEqual(["cover"]);
  });

  it("reports every problem at once, not just the first", () => {
    const issues = publishIssues({
      title: "short",
      primaryCategory: null,
      topicTags: [],
      language: null,
      coverImageUrl: "https://example.com/a.webp",
      coverImageAlt: null,
    });
    expect(issues.map((issue) => issue.step)).toEqual([
      "editor",
      "category",
      "topics",
      "language",
      "cover",
    ]);
  });
});
