"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { AvatarColor } from "@/lib/types";

export type FollowedWriter = {
  id: string;
  name: string;
  badgeSlug?: string | null;
  initials: string;
  color: AvatarColor;
  image: string | null;
  profileHref: string | null;
  isOnline: boolean;
  unreadPosts: number;
};

// Stable reference, not a fresh `[]` per render — same reasoning as
// notifications-system.tsx's own EMPTY_NOTIFICATIONS: a logged-out visitor
// (or a session still resolving) never has anything fetched to show, so
// there's no top-level markup difference between "pending" and "no
// session" that could cause a hydration mismatch — both render this same
// empty list on the server and on the client's first paint.
const EMPTY_WRITERS: FollowedWriter[] = [];

export function useFollowedWriters() {
  const { data: session } = authClient.useSession();
  const [fetched, setFetched] = useState<FollowedWriter[]>([]);

  useEffect(() => {
    if (!session) return;

    let cancelled = false;
    fetch("/api/user/followed-writers")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { writers: FollowedWriter[] } | null) => {
        if (!cancelled && data) setFetched(data.writers);
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  return session ? fetched : EMPTY_WRITERS;
}
