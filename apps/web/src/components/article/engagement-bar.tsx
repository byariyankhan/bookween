"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMountedSession } from "@/lib/use-mounted-session";
import { ArticleEngagementIcon } from "./engagement-icons";
import { ReportArticleSheet } from "./report-article-sheet";

type ReactionValue = "like" | "dislike" | null;

function formatCount(value: number) {
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1))}M`;
  if (value >= 1_000) return `${Number((value / 1_000).toFixed(1))}K`;
  return String(value);
}

export function EngagementBar({
  postId,
  initialLikeCount,
  initialReaction,
  initiallyBookmarked,
  commentCount,
  shareUrl,
  shareTitle,
  feedRestState = null,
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
}) {
  const router = useRouter();
  const { data: session } = useMountedSession();
  const [reaction, setReaction] = useState<ReactionValue>(initialReaction);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [isBookmarked, setIsBookmarked] = useState(initiallyBookmarked);
  const [isReacting, setIsReacting] = useState(false);
  const [isBookmarkSaving, setIsBookmarkSaving] = useState(false);
  const [restState, setRestState] = useState(feedRestState);

  async function toggleShowAgain() {
    if (!restState) return;
    const next = restState === "resting" ? "restored" : "resting";
    setRestState(next);
    const response =
      next === "restored"
        ? await fetch("/api/feed/preference", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId, state: "restore" }) })
        : await fetch("/api/feed/preference", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ postId }) });
    if (!response.ok) setRestState(restState);
  }
  const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");
  const [isReportOpen, setIsReportOpen] = useState(false);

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
    // (dislikes aren't shown as a public number, matching the reference).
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

  async function handleBookmark() {
    if (isBookmarkSaving || !requireSession()) return;
    setIsBookmarkSaving(true);
    const next = !isBookmarked;

    const response = next
      ? await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId }),
        })
      : await fetch(`/api/bookmarks/${postId}`, { method: "DELETE" });

    setIsBookmarkSaving(false);
    if (response.ok) setIsBookmarked(next);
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
      <div className="mt-8 flex h-14 items-center border border-accent/10 bg-canvas px-3 shadow-[0_10px_28px_rgb(0_0_0/0.25)] md:hidden">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Like"
            aria-pressed={reaction === "like"}
            disabled={isReacting}
            onClick={() => void setReactionValue(reaction === "like" ? null : "like")}
            className={`flex h-[30px] items-center gap-1.5 rounded-pill border px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              reaction === "like"
                ? "border-accent/30 bg-accent/20 text-accent"
                : "border-accent/20 bg-accent/[0.08] text-accent"
            }`}
          >
            <ArticleEngagementIcon name="like" className="size-4 text-text" />
            <span>{formatCount(likeCount)}</span>
          </button>
          <button
            type="button"
            aria-label="Dislike"
            aria-pressed={reaction === "dislike"}
            disabled={isReacting}
            onClick={() => void setReactionValue(reaction === "dislike" ? null : "dislike")}
            className={`flex size-[30px] items-center justify-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              reaction === "dislike"
                ? "border-accent/30 bg-accent/20 text-accent"
                : "border-accent/10 bg-accent/[0.08] text-text"
            }`}
          >
            <ArticleEngagementIcon name="dislike" className="size-3.5" />
          </button>
        </div>

        <span className="mx-1.5 h-5 w-px bg-accent/10" aria-hidden="true" />

        <a
          href="#comments"
          aria-label={`${formatCount(commentCount)} comments`}
          className="flex h-7 items-center gap-1 rounded-pill border border-accent/10 px-2 text-xs font-semibold text-accent transition-colors active:bg-accent/10"
        >
          <ArticleEngagementIcon name="comment" className="size-4" />
          <span>{formatCount(commentCount)}</span>
        </a>

        <span className="mx-1.5 h-5 w-px bg-accent/10" aria-hidden="true" />

        <button
          type="button"
          aria-label={shareStatus === "copied" ? "Link copied" : "Share article"}
          onClick={() => void handleShare()}
          className="flex size-7 items-center justify-center rounded-full border border-accent/10 text-accent transition-colors active:bg-accent/10"
        >
          <ArticleEngagementIcon name="share" className="size-4" />
        </button>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            aria-label={isBookmarked ? "Remove bookmark" : "Save article"}
            aria-pressed={isBookmarked}
            disabled={isBookmarkSaving}
            onClick={() => void handleBookmark()}
            className={`flex size-7 items-center justify-center rounded-full border border-accent/10 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              isBookmarked ? "bg-accent/15 text-accent" : "text-accent active:bg-accent/10"
            }`}
          >
            <ArticleEngagementIcon
              name={isBookmarked ? "bookmark-filled" : "bookmark"}
              className="size-4"
            />
          </button>
          <span className="h-5 w-px bg-accent" aria-hidden="true" />
          <button
            type="button"
            aria-label="Report article"
            onClick={openReport}
            className="flex size-7 items-center justify-center text-accent focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArticleEngagementIcon name="report" className="size-4" />
          </button>
        </div>
      </div>
      {isReportOpen && (
        <ReportArticleSheet targetType="article" targetId={postId} onClose={() => setIsReportOpen(false)} />
      )}

      <div className="mt-10 hidden flex-wrap items-center justify-between gap-3 border-y border-border py-3 md:flex">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center overflow-hidden rounded-pill border border-border bg-surface">
          <button
            type="button"
            aria-label="Like"
            aria-pressed={reaction === "like"}
            disabled={isReacting}
            onClick={() => void setReactionValue(reaction === "like" ? null : "like")}
            className={`flex h-9 items-center gap-2 px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              reaction === "like" ? "bg-accent/15 text-accent" : "text-text hover:bg-surface-hover"
            }`}
          >
            <ArticleEngagementIcon name="like" className="size-[18px]" />
            <span>{formatCount(likeCount)}</span>
          </button>
          <span className="h-6 w-px bg-border" aria-hidden="true" />
          <button
            type="button"
            aria-label="Dislike"
            aria-pressed={reaction === "dislike"}
            disabled={isReacting}
            onClick={() => void setReactionValue(reaction === "dislike" ? null : "dislike")}
            className={`flex h-9 items-center px-3.5 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              reaction === "dislike" ? "bg-accent/15 text-accent" : "text-text hover:bg-surface-hover"
            }`}
          >
            <ArticleEngagementIcon name="dislike" className="size-[18px]" />
          </button>
        </div>

        <a
          href="#comments"
          className="flex h-9 items-center gap-2 rounded-pill border border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-surface-hover"
        >
          <ArticleEngagementIcon name="comment" className="size-[18px]" />
          <span>{formatCount(commentCount)}</span>
          <span className="text-text-muted">Comment</span>
        </a>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="flex h-9 items-center gap-2 rounded-pill border border-border bg-surface px-3.5 text-sm font-medium text-text transition-colors hover:bg-surface-hover"
        >
          <ArticleEngagementIcon name="share" className="size-[18px]" />
          <span>{shareStatus === "copied" ? "Copied!" : "Share"}</span>
        </button>
      </div>

      <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={isBookmarked ? "Remove bookmark" : "Save to bookmarks"}
        aria-pressed={isBookmarked}
        disabled={isBookmarkSaving}
        onClick={() => void handleBookmark()}
        className={`flex h-9 items-center gap-2 rounded-pill border border-border px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          isBookmarked ? "bg-accent/15 text-accent" : "text-text hover:bg-surface-hover"
        }`}
      >
        {isBookmarked ? (
          <ArticleEngagementIcon name="bookmark-filled" className="h-[15px] w-3" />
        ) : (
          <ArticleEngagementIcon name="bookmark" className="size-[15px]" />
        )}
        <span>Save</span>
      </button>
      {/* The report flag existed only in the mobile bar — desktop had no
          way to open the report popup (frame 269:2165) at all. */}
      <button
        type="button"
        aria-label="Report article"
        onClick={openReport}
        className="flex size-9 items-center justify-center rounded-pill border border-border text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
      >
        <ArticleEngagementIcon name="report" className="size-4" />
      </button>
      </div>
      </div>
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
    </>
  );
}
