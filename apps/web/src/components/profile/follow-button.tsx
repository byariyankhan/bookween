"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMountedSession } from "@/lib/use-mounted-session";

export function FollowButton({
  userId,
  initiallyFollowing,
  variant = "default",
  className = "",
}: {
  userId: string;
  initiallyFollowing: boolean;
  variant?: "default" | "compact";
  className?: string;
}) {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [isFollowing, setIsFollowing] = useState(initiallyFollowing);
  const [isSaving, setIsSaving] = useState(false);

  // No follow-yourself button — that's the only case fully hidden.
  // Rendering nothing until the session is known (rather than as soon as
  // `session` is merely falsy) avoids a flash of this button on your own
  // profile while the session is still loading in on refresh.
  if (isPending) return null;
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
      className={`${
        variant === "compact" ? "h-5 w-auto px-2 text-[11px]" : "h-10 w-[110px] text-sm"
      } rounded-pill font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${
        isFollowing
          ? "border border-text-muted/30 bg-surface text-text hover:bg-surface-hover"
          : variant === "compact"
            ? "border border-accent bg-transparent text-accent hover:bg-accent/10"
            : "btn-primary text-accent-contrast"
      } ${className}`}
    >
      {isFollowing ? "Following" : "Follow"}
    </button>
  );
}
