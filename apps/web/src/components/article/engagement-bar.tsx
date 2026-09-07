"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMountedSession } from "@/lib/use-mounted-session";
import { useArticleBookmark } from "@/lib/use-article-bookmark";
import { ArticleEngagementIcon } from "./engagement-icons";
import { ReportArticleSheet } from "./report-article-sheet";

type ReactionValue = "like" | "dislike" | null;
type TopicState = "more" | "less" | null;

// Enough topic names to make the effect concrete without turning the line
// into a tag dump — the reader needs to recognise what they just tuned,
// not audit it.
const TOPIC_LABELS_SHOWN = 3;

function formatTopicLabels(labels: string[]): string {
  const shown = labels.slice(0, TOPIC_LABELS_SHOWN);
  const rest = labels.length - shown.length;
  const list =
    shown.length > 1
      ? `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`
      : (shown[0] ?? "");
  return rest > 0 ? `${list} +${rest} more` : list;
}

function formatCount(value: number) {
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1))}M`;
  if (value >= 1_000) return `${Number((value / 1_000).toFixed(1))}K`;
  return String(value);
}

// One pill, one set of measurements, per the engagement bar in 05.02
// (256:2) — the fuller of the two drawings: 05.01 (234:68) draws the same
// bar without Share or Report, because a phone reaches those from the
// article's own header. 05.02 draws all six, which is what a single
// responsive component needs, since at desktop width there is no such
// header. Where the two frames disagree, the one that keeps every action
// reachable wins.
//
// The active state tints the same pill rather than changing its shape, so
// liking an article does not move the row's furniture.
const PILL =
  "flex h-8 items-center gap-1.5 rounded-pill border px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-accent";
const PILL_IDLE = "border-border/60 bg-card/40 text-accent hover:bg-card";
const PILL_ACTIVE = "border-accent/40 bg-accent/15 text-accent-soft";
const DIVIDER = "mx-0.5 h-5 w-px shrink-0 bg-border";

// 05.01 Article Reading — the engagement row, ONE tree for both widths.
//
// This used to be a mobile bar (md:hidden) and a desktop bar (hidden
// md:flex) with different shapes, different affordances and two copies of
// every handler — the same split the article page itself was merged to
// end, left behind inside this component.
//
// The frame keeps Share and Report out of the row because a phone reaches
// them from the article's own header bar. A single responsive component
// cannot: at desktop width there is no such header, only the site navbar.
// So they are in the row at every width, in the row's own pill language,
// rather than reachable on one breakpoint and missing on the other.
export function EngagementBar({
  postId,
  initialLikeCount,
  initialReaction,
  initiallyBookmarked,
  commentCount,
  shareUrl,
  shareTitle,
  feedRestState = null,
  feedTopic = null,
}: {
  postId: string;
  initialLikeCount: number;
  initialReaction: ReactionValue;
  initiallyBookmarked: boolean;
  commentCount: number;
  shareUrl: string;
  shareTitle: string;
  // Reach Engine 'Show again' control: 'resting' = this reader has read
  // the article so it's resting from their home feed; 'restored' = they
  // asked for it back. null/undefined = no row to show (guests, unread).
  feedRestState?: "resting" | "restored" | null;
  // 'More/Less like this' (0073): the article's topic labels, and where
  // this reader currently stands on them. null = nothing to tune (an
  // article with no category and no tags).
  feedTopic?: { state: TopicState; labels: string[] } | null;
}) {
  const router = useRouter();
  const { data: session } = useMountedSession();
  const [reaction, setReaction] = useState<ReactionValue>(initialReaction);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [isReacting, setIsReacting] = useState(false);
  const [restState, setRestState] = useState(feedRestState);
  const [topicState, setTopicState] = useState<TopicState>(feedTopic?.state ?? null);
  const [isTuning, setIsTuning] = useState(false);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");
  const [isReportOpen, setIsReportOpen] = useState(false);
  // Shared with the article header's own Save button — the frame draws
  // Save in both places, so they cannot each own a private boolean.
  const { isBookmarked, isSaving: isBookmarkSaving, toggle: toggleBookmark } =
    useArticleBookmark(postId, initiallyBookmarked);

  async function toggleShowAgain() {
    if (!restState) return;
    const next = restState === "resting" ? "restored" : "resting";
    setRestState(next);
    const response =
      next === "restored"
        ? await fetch("/api/feed/preference", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ postId, state: "restore" }),
          })
        : await fetch("/api/feed/preference", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ postId }),
          });
    if (!response.ok) setRestState(restState);
  }

  // "More/Less like this" — the reader's explicit topic control. Pressing
  // the pill they are already on is the undo, same convention as the
  // like/dislike pills above it.
  async function setTopicPreference(value: "more" | "less") {
    if (isTuning || !requireSession()) return;
    const previous = topicState;
    const next = previous === value ? null : value;

    setIsTuning(true);
    setTopicState(next);
    const response = await fetch("/api/feed/topic-preference", {
      method: next ? "POST" : "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next ? { postId, state: next } : { postId }),
    });
    setIsTuning(false);
    if (!response.ok) setTopicState(previous);
  }

  // Same "still show it, send to login on click" convention as
  // Follow/Message — never hide these outright for a logged-out visitor.
  function requireSession(): boolean {
    if (session) return true;
    router.push("/login");
    return false;
  }

  async function setReactionValue(next: ReactionValue) {
    if (isReacting || !requireSession()) return;

    setIsReacting(true);
    const previousReaction = reaction;
    const previousCount = likeCount;

    // Optimistic — only the "like" side of the toggle ever moves the count
    // (dislikes aren't shown as a public number, matching the frame).
    setReaction(next);
    setLikeCount(
      previousCount + (next === "like" ? 1 : 0) - (previousReaction === "like" ? 1 : 0),
    );

    const response = await fetch(`/api/articles/${postId}/reaction`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: next }),
    });
    setIsReacting(false);

    if (!response.ok) {
      setReaction(previousReaction);
      setLikeCount(previousCount);
      return;
    }

    const data: { value: ReactionValue; likeCount: number } = await response.json();
    setReaction(data.value);
    setLikeCount(data.likeCount);
  }

  async function handleShare() {
    const nav = typeof navigator === "undefined" ? null : navigator;
    if (nav?.share) {
      try {
        await nav.share({ title: shareTitle, url: shareUrl });
      } catch {
        // User dismissed the native share sheet — not an error.
      }
      return;
    }

    await nav?.clipboard.writeText(shareUrl);
    setShareStatus("copied");
    window.setTimeout(() => setShareStatus("idle"), 2000);
  }

  function openReport() {
    if (!requireSession()) return;
    setIsReportOpen(true);
  }

  return (
    <>
      <div className="mt-6 flex h-14 items-center justify-between gap-1.5 rounded-2xl border border-border bg-canvas px-3 shadow-[0_10px_28px_-10px_rgb(0_0_0/0.25)] md:mt-10">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Like"
            aria-pressed={reaction === "like"}
            disabled={isReacting}
            onClick={() => void setReactionValue(reaction === "like" ? null : "like")}
            className={`${PILL} ${reaction === "like" ? PILL_ACTIVE : PILL_IDLE}`}
          >
            <ArticleEngagementIcon name="like" className="size-3.5" />
            <span>{formatCount(likeCount)}</span>
          </button>
          <button
            type="button"
            aria-label="Dislike"
            aria-pressed={reaction === "dislike"}
            disabled={isReacting}
            onClick={() => void setReactionValue(reaction === "dislike" ? null : "dislike")}
            className={`${PILL} ${reaction === "dislike" ? PILL_ACTIVE : PILL_IDLE}`}
          >
            <ArticleEngagementIcon name="dislike" className="size-3.5" />
          </button>
          <span className={DIVIDER} aria-hidden="true" />
          <a
            href="#comments"
            aria-label={`${formatCount(commentCount)} comments`}
            className={`${PILL} ${PILL_IDLE}`}
          >
            <ArticleEngagementIcon name="comment" className="size-3.5" />
            <span>{formatCount(commentCount)}</span>
          </a>
          <span className={DIVIDER} aria-hidden="true" />
          <button
            type="button"
            aria-label={shareStatus === "copied" ? "Link copied" : "Share article"}
            onClick={() => void handleShare()}
            className={`${PILL} ${PILL_IDLE}`}
          >
            <ArticleEngagementIcon name="share" className="size-3.5" />
            <span className="hidden md:inline">
              {shareStatus === "copied" ? "Copied!" : "Share"}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={isBookmarked ? "Remove bookmark" : "Save article"}
            aria-pressed={isBookmarked}
            disabled={isBookmarkSaving}
            onClick={() => void toggleBookmark()}
            className={`${PILL} ${isBookmarked ? PILL_ACTIVE : PILL_IDLE}`}
          >
            <ArticleEngagementIcon
              name={isBookmarked ? "bookmark-filled" : "bookmark"}
              className="size-3.5"
            />
            <span className="hidden md:inline">{isBookmarked ? "Saved" : "Save"}</span>
          </button>
          <span className={DIVIDER} aria-hidden="true" />
          <button
            type="button"
            aria-label="Report article"
            onClick={openReport}
            className={`${PILL} ${PILL_IDLE}`}
          >
            <ArticleEngagementIcon name="report" className="size-3.5" />
          </button>
        </div>
      </div>
      {/* Feed controls. The topic control leads: a reader who has just
          finished an article has an opinion about the SUBJECT, and this
          is the one moment they know it. "Show again" — an opinion about
          this single article, which almost nobody has on the way out —
          stays reachable underneath it, in quieter type. */}
      {feedTopic && feedTopic.labels.length > 0 && (
        <div className="mt-3 rounded-2xl border border-border/60 bg-card/30 px-3 py-2.5">
          <p className="text-xs text-text-muted">
            {topicState === "more" ? (
              <>
                More <span className="text-text">{formatTopicLabels(feedTopic.labels)}</span> in
                your home feed.
              </>
            ) : topicState === "less" ? (
              <>
                Less <span className="text-text">{formatTopicLabels(feedTopic.labels)}</span> in
                your home feed.
              </>
            ) : (
              <>
                More like this? This is filed under{" "}
                <span className="text-text">{formatTopicLabels(feedTopic.labels)}</span>.
              </>
            )}
          </p>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              aria-pressed={topicState === "more"}
              disabled={isTuning}
              onClick={() => void setTopicPreference("more")}
              className={`${PILL} ${topicState === "more" ? PILL_ACTIVE : PILL_IDLE}`}
            >
              Show me more
            </button>
            <button
              type="button"
              aria-pressed={topicState === "less"}
              disabled={isTuning}
              onClick={() => void setTopicPreference("less")}
              className={`${PILL} ${topicState === "less" ? PILL_ACTIVE : PILL_IDLE}`}
            >
              Show me less
            </button>
          </div>
        </div>
      )}
      {restState && (
        <p className="mt-2 px-1 text-xs text-text-muted">
          {restState === "resting"
            ? "You've read this — it's resting from your home feed."
            : "This will show in your home feed again."}{" "}
          <button
            type="button"
            onClick={() => void toggleShowAgain()}
            className="font-medium text-accent underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-accent"
          >
            {restState === "resting" ? "Show again" : "Undo"}
          </button>
        </p>
      )}
      {isReportOpen && (
        <ReportArticleSheet
          targetType="article"
          targetId={postId}
          onClose={() => setIsReportOpen(false)}
        />
      )}
    </>
  );
}
