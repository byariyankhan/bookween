"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function FollowButton({
  userId,
  initiallyFollowing,
}: {
  userId: string;
  initiallyFollowing: boolean;
}) {
  const { data: session } = authClient.useSession();
  const [isFollowing, setIsFollowing] = useState(initiallyFollowing);
  const [isSaving, setIsSaving] = useState(false);

  // No follow-yourself button, and nothing to show while logged out — same
  // pattern as BookmarkButton (src/components/article/bookmark-button.tsx).
  if (!session || session.user.id === userId) return null;

  async function toggle() {
    if (isSaving) return;
    setIsSaving(true);
    const next = !isFollowing;

    const response = await fetch(`/api/follow/${userId}`, {
      method: next ? "POST" : "DELETE",
    });

    setIsSaving(false);
    if (response.ok) {
      setIsFollowing(next);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={isSaving}
      aria-pressed={isFollowing}
      className={`h-10 w-[110px] rounded-pill text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${
        isFollowing
          ? "border border-text-muted/30 bg-surface text-text hover:bg-surface-hover"
          : "bg-accent text-accent-contrast hover:bg-accent-hover"
      }`}
    >
      {isFollowing ? "Following" : "Follow"}
    </button>
  );
}
