"use client";

import { useState } from "react";

export function ProfileActions() {
  const [isFollowing, setIsFollowing] = useState(false);
  const [isMessageQueued, setIsMessageQueued] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        aria-pressed={isFollowing}
        onClick={() => setIsFollowing((value) => !value)}
        className="h-10 w-[110px] rounded-pill bg-accent text-sm font-semibold text-accent-contrast transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
      >
        {isFollowing ? "Following" : "Follow"}
      </button>
      <button
        type="button"
        aria-pressed={isMessageQueued}
        onClick={() => setIsMessageQueued((value) => !value)}
        className="h-10 w-[110px] rounded-pill border border-text-muted/30 bg-surface text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
      >
        {isMessageQueued ? "Queued" : "Message"}
      </button>
    </div>
  );
}
