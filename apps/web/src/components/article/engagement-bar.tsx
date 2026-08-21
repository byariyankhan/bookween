"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookmarkFilledIcon,
  BookmarkIcon,
  MessageCircleIcon,
  ShareIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "@/components/ui/icons";
import { useMountedSession } from "@/lib/use-mounted-session";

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
}: {
  postId: string;
  initialLikeCount: number;
  initialReaction: ReactionValue;
  initiallyBookmarked: boolean;
  commentCount: number;
  shareUrl: string;
  shareTitle: string;
}) {
  const router = useRouter();
  const { data: session } = useMountedSession();
  const [reaction, setReaction] = useState<ReactionValue>(initialReaction);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [isBookmarked, setIsBookmarked] = useState(initiallyBookmarked);
  const [isReacting, setIsReacting] = useState(false);
  const [isBookmarkSaving, setIsBookmarkSaving] = useState(false);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");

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

  return (
    <div className="mt-12 flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center overflow-hidden rounded-pill border border-border">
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
            <ThumbsUpIcon className="size-[18px]" aria-hidden="true" />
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
            <ThumbsDownIcon className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <a
          href="#comments"
          className="flex h-9 items-center gap-2 rounded-pill border border-border px-3.5 text-sm font-medium text-text transition-colors hover:bg-surface-hover"
        >
          <MessageCircleIcon className="size-[18px]" aria-hidden="true" />
          <span>{formatCount(commentCount)}</span>
          <span className="text-text-muted">Comment</span>
        </a>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="flex h-9 items-center gap-2 rounded-pill border border-border px-3.5 text-sm font-medium text-text transition-colors hover:bg-surface-hover"
        >
          <ShareIcon className="size-[18px]" aria-hidden="true" />
          <span>{shareStatus === "copied" ? "Copied!" : "Share"}</span>
        </button>
      </div>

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
          <BookmarkFilledIcon className="h-[15px] w-3" aria-hidden="true" />
        ) : (
          <BookmarkIcon className="size-[15px]" aria-hidden="true" />
        )}
        <span>Save</span>
      </button>
    </div>
  );
}
