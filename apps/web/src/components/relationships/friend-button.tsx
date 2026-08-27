"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UnfriendSheet } from "@/components/relationships/unfriend-sheet";
import { useMountedSession } from "@/lib/use-mounted-session";

export type FriendStatus = "none" | "pending-sent" | "pending-received" | "friends";

// Real mutual-connection button, backed by `friendRequest` (see
// 0025_friend_requests.ts and /api/friends/[userId]). One button toggles
// through all four states — the same "click always moves the relationship
// forward or back exactly one real step" pattern FollowButton already
// uses, just with two more states. The server (not this component) is the
// source of truth for which action a click is actually allowed to take;
// this only reflects whatever the server just confirmed.
export function FriendButton({
  userId,
  name,
  image = null,
  initialStatus,
  className = "",
}: {
  userId: string;
  // For the unfriend confirmation sheet (the designed mobile-unfriend
  // popup) — without a name it falls back to a plain window.confirm.
  name?: string;
  image?: string | null;
  initialStatus: FriendStatus;
  className?: string;
}) {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [status, setStatus] = useState<FriendStatus>(initialStatus);
  const [isSaving, setIsSaving] = useState(false);
  const [showUnfriendSheet, setShowUnfriendSheet] = useState(false);

  if (isPending) return null;
  if (session && session.user.id === userId) return null;

  async function act(method: "POST" | "DELETE"): Promise<boolean> {
    if (isSaving) return false;
    if (!session) {
      router.push("/login");
      return false;
    }
    setIsSaving(true);
    const response = await fetch(`/api/friends/${userId}`, { method });
    setIsSaving(false);
    if (!response.ok) return false;
    const body = (await response.json()) as { status: FriendStatus };
    setStatus(body.status);
    return true;
  }

  if (status === "friends") {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (name) {
              setShowUnfriendSheet(true);
              return;
            }
            if (window.confirm("Remove this friend? You can send a new request later.")) {
              void act("DELETE");
            }
          }}
          disabled={isSaving}
          className={`h-10 rounded-pill border border-text-muted/30 bg-surface text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
        >
          Friends
        </button>
        {showUnfriendSheet && name && (
          <UnfriendSheet
            name={name}
            image={image}
            onCancel={() => setShowUnfriendSheet(false)}
            onConfirm={() => act("DELETE")}
          />
        )}
      </>
    );
  }

  if (status === "pending-sent") {
    return (
      <button
        type="button"
        onClick={() => void act("DELETE")}
        disabled={isSaving}
        className={`h-10 rounded-pill border border-text-muted/30 bg-surface text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      >
        Request Sent
      </button>
    );
  }

  if (status === "pending-received") {
    return (
      <div className={`flex flex-col gap-1 ${className}`}>
        <button
          type="button"
          onClick={() => void act("POST")}
          disabled={isSaving}
          className="btn-primary h-10 w-full rounded-pill text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          Accept Request
        </button>
        <button
          type="button"
          onClick={() => void act("DELETE")}
          disabled={isSaving}
          className="text-center text-[11px] text-text-muted underline-offset-2 hover:text-text hover:underline disabled:cursor-not-allowed"
        >
          Decline
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void act("POST")}
      disabled={isSaving}
      className={`btn-primary h-10 rounded-pill text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      Add Friend
    </button>
  );
}
