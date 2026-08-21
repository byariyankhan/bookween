"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function MessageButton({ userId }: { userId: string }) {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [isStarting, setIsStarting] = useState(false);

  // No messaging yourself — that's the only case fully hidden.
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
    if (!response.ok) return;

    const data: { conversationId: string } = await response.json();
    router.push(`/messages/${data.conversationId}`);
  }

  return (
    <button
      type="button"
      onClick={openConversation}
      disabled={isStarting}
      className="h-10 w-[110px] rounded-pill border border-text-muted/30 bg-surface text-sm font-semibold text-text transition-colors hover:border-text-muted/50 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
    >
      Message
    </button>
  );
}
