"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function FollowButton({
  userId,
  initiallyFollowing,
}: {
  userId: string;
  initiallyFollowing: boolean;
}) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [isFollowing, setIsFollowing] = useState(initiallyFollowing);
  const [isSaving, setIsSaving] = useState(false);

  // No follow-yourself button — that's the only case fully hidden.
  if (session && session.user.id === userId) return null;

  async function toggle() {
    if (isSaving) return;
    // Logged-out visitors still see the button; send them to log in instead
    // of hiding it, so the profile always shows all 3 actions.
    if (!session) {
      router.push("/login");
      return;
    }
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
          : "btn-primary text-accent-contrast"
      }`}
    >
      {isFollowing ? "Following" : "Follow"}
    </button>
  );
}
