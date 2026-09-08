"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { UnfriendSheet } from "@/components/relationships/unfriend-sheet";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import {
  ArrowLeftIcon,
  DotsHorizontalIcon,
  SearchIcon,
  UserPlusIcon,
  UsersIcon,
} from "@/components/ui/icons";
import { WriterBadge } from "@/components/verification/writer-badge";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { FriendListItem, PendingFriendRequest } from "@/server/friends";

// The Friends page, rebuilt against the "mobile-friends-list" Figma frame
// (409:4): search, a Friend Requests section (cards with real
// Confirm/Delete and a real, computed mutual-friends strip), and the All
// Friends list (online badge, "⋯" opening the unfriend sheet). Two
// deliberate deviations from the frame, per standing product rules:
// - no "@handle" line under names (no handle concept exists on Bookween);
// - no "See All" on requests (every request renders inline — there is no
//   separate requests page for it to lead to).
// The header's add-friend action goes to /search, the real place to find
// people. Desktop shares the same content in a centered column.
export function FriendsPage({
  initialFriends,
  initialRequests,
}: {
  initialFriends: FriendListItem[];
  initialRequests: PendingFriendRequest[];
}) {
  const router = useRouter();
  const [friends, setFriends] = useState(initialFriends);
  // Requests never leave the list on action — each card swaps to a small
  // resolved line instead (matching the notification cards' behavior), so
  // the section reads as a record of what just happened.
  const requests = initialRequests;
  const [resolvedRequests, setResolvedRequests] = useState<Map<string, "confirmed" | "deleted">>(
    new Map(),
  );
  const [search, setSearch] = useState("");
  const [actingOn, setActingOn] = useState<string | null>(null);
  const [unfriendTarget, setUnfriendTarget] = useState<FriendListItem | null>(null);

  const visibleFriends = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return friends;
    return friends.filter((friend) => friend.name.toLowerCase().includes(query));
  }, [friends, search]);

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  }

  async function confirmRequest(request: PendingFriendRequest) {
    if (actingOn) return;
    setActingOn(request.requesterId);
    const response = await fetch(`/api/friends/${request.requesterId}`, { method: "POST" });
    setActingOn(null);
    if (!response.ok) return;
    const body = (await response.json()) as { status: string };
    if (body.status === "friends") {
      setResolvedRequests((current) => new Map(current).set(request.requesterId, "confirmed"));
      setFriends((current) => [
        {
          id: request.requesterId,
          name: request.name,
          initials: request.initials,
          badgeSlug: null,
          image: request.image,
          profileHref: request.profileHref,
          isOnline: false,
        },
        ...current,
      ]);
    }
  }

  async function deleteRequest(request: PendingFriendRequest) {
    if (actingOn) return;
    setActingOn(request.requesterId);
    // pendingOnly: the decline path — can only ever remove a still-pending
    // row, never an accepted friendship (see /api/friends/[userId]).
    const response = await fetch(`/api/friends/${request.requesterId}?pendingOnly=1`, {
      method: "DELETE",
    });
    setActingOn(null);
    if (!response.ok) return;
    setResolvedRequests((current) => new Map(current).set(request.requesterId, "deleted"));
  }

  async function unfriend(friend: FriendListItem): Promise<boolean> {
    const response = await fetch(`/api/friends/${friend.id}`, { method: "DELETE" });
    if (!response.ok) return false;
    setFriends((current) => current.filter((item) => item.id !== friend.id));
    return true;
  }

  const openRequests = requests.filter((request) => !resolvedRequests.has(request.requesterId));

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-24 md:pb-16">
      <header className="flex h-14 items-center justify-between bg-canvas px-4 md:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Go back"
            onClick={goBack}
            className="tap-target flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeftIcon className="size-5" aria-hidden="true" />
          </button>
          <h1 className="text-lg font-bold text-text">Friends</h1>
        </div>
        <Link
          href="/search"
          aria-label="Find people"
          className="tap-target flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          {/* size-5, matching the back arrow at the other end of this same
              header row. The bespoke 22px made the two visibly unequal;
              icons of the same rank share a class and let the shared 24x24
              grid decide the rest. */}
          <UserPlusIcon className="size-5" aria-hidden="true" />
        </Link>
      </header>

      <main className="mx-auto max-w-[640px] px-4 pt-4 md:max-w-[1248px] md:px-6 md:pt-8">
        <div className="mb-5 hidden items-center justify-between md:flex">
          <h1 className="text-[28px] font-bold text-text">Friends</h1>
          <Link
            href="/search"
            aria-label="Find people"
            className="flex size-[42px] items-center justify-center rounded-control border border-border text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            {/* size-5, matching the back arrow at the other end of this same
              header row. The bespoke 22px made the two visibly unequal;
              icons of the same rank share a class and let the shared 24x24
              grid decide the rest. */}
          <UserPlusIcon className="size-5" aria-hidden="true" />
          </Link>
        </div>

        <label className="flex h-[42px] items-center gap-2.5 rounded-card border border-border bg-input px-3.5 md:h-12">
          <SearchIcon className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search friends..."
            className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
          />
        </label>

        {/* 909:473 / 909:495 put requests and the friends list side by side
            at desktop — 520 and 620 of the 1200 column, 60px apart. Below md
            they stack, which is the phone frame. The grid columns are
            proportional rather than fixed so the pair still fits a 900px
            window without a horizontal scrollbar.

            The frame's "See All" on the requests header is not built: every
            pending request renders inline, so there is no second page for it
            to lead to. Nor are the frame's @handles — Bookween has no handle
            concept, only the profile code in the URL. */}
        <div className="md:mt-6 md:grid md:grid-cols-[minmax(0,520fr)_minmax(0,620fr)] md:items-start md:gap-[60px]">
        {requests.length > 0 && (
          <section className="mt-5 md:mt-0" aria-label="Friend requests">
            <h2 className="flex items-baseline gap-1.5">
              <span className="text-[15px] font-bold text-text">Friend Requests</span>
              <span className="text-[13px] font-medium text-text-muted">({openRequests.length})</span>
            </h2>
            <div className="mt-3 flex flex-col gap-2.5">
              {requests.map((request) => {
                const resolved = resolvedRequests.get(request.requesterId);
                return (
                  <div
                    key={request.requesterId}
                    className="flex flex-col gap-3.5 rounded-card border border-border bg-canvas p-4 md:gap-[18px]"
                  >
                    <Link
                      href={request.profileHref ?? "#"}
                      className="flex items-center gap-3 focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <UserAvatar name={request.name} image={request.image} className="size-11 text-sm md:size-12" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-bold text-text">{request.name}</p>
                        {request.mutualCount > 0 && (
                          <span className="mt-1 flex items-center gap-1.5">
                            <span className="flex" aria-hidden="true">
                              {request.mutualPreviews.map((mutual, index) => (
                                <UserAvatar
                                  key={mutual.id}
                                  name={mutual.name}
                                  image={mutual.image}
                                  className={`size-4 border-[1.5px] border-surface-hover text-[7px] ${index > 0 ? "-ml-1.5" : ""}`}
                                />
                              ))}
                            </span>
                            <span className="text-xs font-medium text-text-muted/70">
                              {request.mutualCount} mutual friend{request.mutualCount === 1 ? "" : "s"}
                            </span>
                          </span>
                        )}
                      </div>
                    </Link>
                    {resolved ? (
                      <p className="text-xs text-text-muted">
                        {resolved === "confirmed" ? "Friend request confirmed." : "Request deleted."}
                      </p>
                    ) : (
                      <div className="flex gap-2.5">
                        <button
                          type="button"
                          disabled={actingOn === request.requesterId}
                          onClick={() => void confirmRequest(request)}
                          className="btn-primary h-9 flex-1 rounded-pill text-[13px] font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          disabled={actingOn === request.requesterId}
                          onClick={() => void deleteRequest(request)}
                          className="h-9 flex-1 rounded-pill border border-border text-[13px] font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-5 h-px bg-border md:hidden" aria-hidden="true" />
          </section>
        )}

        <section className="mt-5 md:mt-0" aria-label="All friends">
          <h2 className="flex items-baseline gap-1.5">
            <span className="text-[15px] font-bold text-text">All Friends</span>
            <span className="text-[13px] font-medium text-text-muted">({friends.length})</span>
          </h2>

          {friends.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-14 text-center">
              <UsersIcon className="size-10 text-text-muted/50" aria-hidden="true" />
              <p className="text-sm text-text-muted">
                No friends yet. Send a request from someone&apos;s profile to get started.
              </p>
            </div>
          ) : visibleFriends.length === 0 ? (
            <p className="py-10 text-center text-sm text-text-muted">No friends match your search.</p>
          ) : (
            <ul className="mt-1.5">
              {visibleFriends.map((friend) => (
                <li key={friend.id} className="flex items-center gap-3 py-2.5 md:gap-3.5 md:py-3">
                  <Link
                    href={friend.profileHref ?? "#"}
                    className="flex min-w-0 flex-1 items-center gap-3 focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <UserAvatar
                      name={friend.name}
                      image={friend.image}
                      isOnline={friend.isOnline}
                      className="size-12 text-sm md:size-[42px]"
                    />
                    <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[15px] font-bold text-text">
                      <span className="truncate">{friend.name}</span>
                      <WriterBadge slug={friend.badgeSlug} />
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={`Options for ${friend.name}`}
                    onClick={() => setUnfriendTarget(friend)}
                    className="flex size-8 shrink-0 items-center justify-center rounded-control text-text-muted transition-colors hover:bg-surface-hover hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <DotsHorizontalIcon className="size-[22px]" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        </div>
      </main>

      {unfriendTarget && (
        <UnfriendSheet
          name={unfriendTarget.name}
          image={unfriendTarget.image}
          onCancel={() => setUnfriendTarget(null)}
          onConfirm={() => unfriend(unfriendTarget)}
        />
      )}

      <div className="md:hidden">
        <MobileBottomNav />
      </div>
    </div>
  );
}
