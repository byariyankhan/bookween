import { MAX_TITLE_LENGTH, MIN_TITLE_LENGTH } from "@/lib/article-title";

// 06.12 (Publish Validation & Error State) draws the publish gate as a list
// of named problems the writer can act on, not a single alert saying the
// first thing that failed. So the rules live here, once, and both the
// Publish Settings screen and the publish endpoint read the same list —
// the screen cannot promise something the server will refuse, and the
// server cannot refuse something the screen never mentioned.
export type PublishIssue = {
  // Which row of Publish Settings fixes it — the screen links each issue
  // to the step that resolves it rather than making the writer guess.
  step: "editor" | "visibility" | "category" | "topics" | "language" | "cover";
  title: string;
  detail: string;
};

export type PublishCandidate = {
  title: string;
  primaryCategory: string | null;
  topicTags: string[];
  language: string | null;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
};

export const MAX_COVER_ALT_LENGTH = 280;

export function publishIssues(post: PublishCandidate): PublishIssue[] {
  const issues: PublishIssue[] = [];
  const titleLength = post.title.trim().length;

  if (titleLength < MIN_TITLE_LENGTH || titleLength > MAX_TITLE_LENGTH) {
    issues.push({
      step: "editor",
      title: "Title length is out of range",
      detail: `A title must be between ${MIN_TITLE_LENGTH} and ${MAX_TITLE_LENGTH} characters (currently ${titleLength}).`,
    });
  }

  if (!post.primaryCategory) {
    issues.push({
      step: "category",
      title: "Choose a category",
      detail: "The category decides where the article sits on the site.",
    });
  }

  // 06.12 lists this as a blocking issue in its own right. Topics are what
  // the feed matches a reader's interests against, so an article with none
  // can only ever be found by whoever already follows the writer.
  if (post.topicTags.length === 0) {
    issues.push({
      step: "topics",
      title: "Choose at least one topic",
      detail: "Topics help readers discover the article.",
    });
  }

  if (!post.language) {
    issues.push({
      step: "language",
      title: "Choose a language",
      detail: "Readers only see articles in the languages they read.",
    });
  }

  // Only when there IS a cover. An article without one is not missing a
  // description of a picture it does not have.
  if (post.coverImageUrl && !post.coverImageAlt?.trim()) {
    issues.push({
      step: "cover",
      title: "Cover alt text missing",
      detail: "Add meaningful alt text for the cover image.",
    });
  }

  return issues;
}
