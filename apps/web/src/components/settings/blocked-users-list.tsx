"use client";

import Link from "next/link";
import { useState } from "react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Toast, useToast } from "@/components/ui/toast";
import type { BlockedUser } from "@/server/blocks";

// 11.09 Blocked Users (653:127). The real list, from the real `userBlock`
// table, with a working unblock.
//
// It shows only the people THIS account blocked. Someone who blocked you
// is not listed, and must not be: being told you have been blocked is the
// one thing a block exists to avoid.
export function BlockedUsersList({ initial }: { initial: BlockedUser[] }) {
  const { toast, showToast } = useToast();
  const [blocked, setBlocked] = useState(initial);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function unblock(user: BlockedUser) {
    if (busyId) return;
    setBusyId(user.id);
    const response = await fetch(`/api/users/${user.id}/block`, { method: "DELETE" });
    setBusyId(null);
    if (!response.ok) {
      showToast("Couldn't unblock — try again.");
      return;
    }
    setBlocked((current) => current.filter((item) => item.id !== user.id));
  }

  if (blocked.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-card px-4 py-8 text-center text-[13px] leading-5 text-text-muted">
        You haven&apos;t blocked anyone. Blocking someone from their profile stops all contact
        and removes any connection between you.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Said once, here, because it is the thing people get wrong about
          unblocking: it does not put back the follow, the friendship or the
          conversation the block removed. */}
      <p className="text-[13px] leading-5 text-text-muted">
        Blocked people can&apos;t message you, follow you or send a friend request. Unblocking
        does not restore anything the block removed — you would both start again.
      </p>

      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {blocked.map((user) => (
          <li key={user.id} className="flex items-center gap-3 px-4 py-3">
            <UserAvatar
              name={user.name}
              image={user.image}
              className="size-10 shrink-0 text-[13px]"
            />
            <span className="min-w-0 flex-1">
              {user.code ? (
                <Link
                  href={`/id/${user.code}`}
                  className="block truncate text-sm font-semibold text-text hover:underline focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {user.name}
                </Link>
              ) : (
                <span className="block truncate text-sm font-semibold text-text">{user.name}</span>
              )}
              <span className="mt-0.5 block text-xs text-text-muted">
                Blocked{" "}
                {new Date(user.blockedAt).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </span>
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => void unblock(user)}
              className="shrink-0 rounded-pill border border-border px-3.5 py-1.5 text-xs font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
            >
              {busyId === user.id ? "…" : "Unblock"}
            </button>
          </li>
        ))}
      </ul>

      <Toast message={toast} />
    </div>
  );
}
