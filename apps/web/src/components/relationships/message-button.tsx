"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { avatarHexForId } from "@/lib/feed-format";
import { requestOpenConversation } from "@/lib/nav-popovers";
import { useMountedSession } from "@/lib/use-mounted-session";
import { getInitials } from "@/lib/user-display";

export function MessageButton({
  userId,
  name,
  image,
  profileHref,
  tone = "surface",
  className = "",
}: {
  userId: string;
  name: string;
  image: string | null;
  profileHref: string;
  // Which button this sits beside, per the Figma profile frames: on a
  // reader's profile (04.05) Message is the accent twin of Add Friend; on a
  // writer's (04.04) it is the quiet twin of Follow.
  tone?: "surface" | "accent";
  className?: string;
}) {
  const router = useRouter();
  const { data: session, isPending } = useMountedSession();
  const [isStarting, setIsStarting] = useState(false);

  // No messaging yourself — that's the only case fully hidden. Rendering
  // nothing until the session is known avoids a flash of this button on
  // your own profile while the session is still loading in.
  if (isPending) return null;
  if (session && session.user.id === userId) return null;

  async function openConversation() {
    if (isStarting) return;
    // Logged-out visitors still see the button; send them to log in instead
    // of hiding it, so the profile always shows all 3 actions.
    if (!session) {
      router.push("/login");
      return;
    }
    setIsStarting(true);

    const response = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });

    setIsStarting(false);
    if (!response.ok) {
      // e.g. a block exists between the two users — surface the reason
      // rather than a silent dead button.
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (body.error) window.alert(body.error);
      return;
    }

    const data: { conversationId: string } = await response.json();

    // Mobile profile/article routes intentionally do not mount the navbar
    // popup, so this must navigate to their real mobile chat surface.
    if (window.matchMedia("(max-width: 767px)").matches) {
      router.push(`/messages/${data.conversationId}`);
      return;
    }

    // Opens the real chat UI in the navbar's MessagesSystem popup (works on
    // both desktop and mobile there) instead of navigating to `/messages/
    // {id}` — that route only ever had a mobile-only view built for it, so
    // a fresh conversation opened this way used to render as a blank page
    // on desktop.
    requestOpenConversation({
      conversationId: data.conversationId,
      otherUserId: userId,
      name,
      initials: getInitials(name),
      color: avatarHexForId(userId),
      image,
      profileHref,
    });
  }

  return (
    <button
      type="button"
      onClick={openConversation}
      disabled={isStarting}
      className={`h-10 w-[110px] rounded-pill text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60 ${
        tone === "accent"
          ? "btn-primary text-accent-contrast hover:opacity-90"
          : "border border-text-muted/30 bg-surface text-text hover:border-text-muted/50"
      } ${className}`}
    >
      Message
    </button>
  );
}
