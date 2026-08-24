"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FollowButton } from "@/components/profile/follow-button";
import { MessageButton } from "@/components/profile/message-button";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import {
  ArrowLeftIcon,
  MapPinIcon,
  OpenBookIcon,
  ShareNodesIcon,
  VerificationBadgeIcon,
} from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { PostPreview } from "@/lib/types";

// The Writer/Author mobile profile — rendered by /id/[code] only when the
// profile's `verifiedCategory` is set (a real staff-approved verification;
// see the decide endpoint), the Reader profile otherwise. This is the
// Reader→Writer branching the role rule describes: every account starts as
// a Reader, and approval is what switches their public profile to this
// layout. Built from the "writer profile mobile" Figma frame (368:121).
//
// Per the confirmed interaction matrix, a Writer profile's actions are
// Follow + Message (a Reader's are Add Friend + Message) — the matrix only
// depends on the target's role.
//
// Deliberately omitted from the reference, both flagged as follow-ups
// rather than shown fake (the project's standing honest-data rule):
// - The "Become a Member ৳99/mo" CTA card — no membership/payment backend
//   exists; a real-looking payment button on a real public profile would
//   mislead actual visitors.
// - Series/Services tab *content* — no series or services concept exists
//   anywhere in the schema. The tabs render with an honest empty state.
const tabs = ["Articles", "Series", "Services", "About"] as const;
type WriterProfileTab = (typeof tabs)[number];

function formatCompactCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(count);
}

export function MobileWriterProfile({
  userId,
  name,
  image,
  code,
  bio,
  location,
  activityText,
  isOnline,
  isFollowing,
  followerCount,
  followingCount,
  joinedLabel,
  posts,
}: {
  userId: string;
  name: string;
  image: string | null;
  code: string;
  bio: string | null;
  location: string | null;
  activityText: string;
  isOnline: boolean;
  isFollowing: boolean;
  followerCount: number;
  followingCount: number;
  joinedLabel: string;
  posts: PostPreview[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<WriterProfileTab>("Articles");

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  }

  async function shareProfile() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: name, text: `${name} on Bookween`, url });
      return;
    }
    await navigator.clipboard?.writeText(url);
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-24 md:hidden">
      <header className="flex h-14 items-center border-b border-border bg-chrome px-5">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className="-ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <p className="ml-3 min-w-0 flex-1 truncate text-base font-bold text-text">{name}</p>
        <button
          type="button"
          aria-label="Share profile"
          onClick={() => void shareProfile()}
          className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ShareNodesIcon className="size-5" aria-hidden="true" />
        </button>
      </header>

      <main className="px-5 pt-6">
        <div className="flex items-center gap-4">
          <UserAvatar
            name={name}
            image={image}
            isOnline={isOnline}
            indicatorSize="profile"
            className="size-20 shrink-0 text-[28px]"
          />
          <dl className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <dd className="text-lg font-bold leading-none text-text">{formatCompactCount(posts.length)}</dd>
              <dt className="text-xs text-text-muted">Articles</dt>
            </div>
            <span className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <dd className="text-lg font-bold leading-none text-text">{formatCompactCount(followerCount)}</dd>
              <dt className="text-xs text-text-muted">Followers</dt>
            </div>
            <span className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <dd className="text-lg font-bold leading-none text-text">{formatCompactCount(followingCount)}</dd>
              <dt className="text-xs text-text-muted">Following</dt>
            </div>
          </dl>
        </div>

        <div className="mt-4 flex items-center gap-1.5">
          <h1 className="min-w-0 truncate text-[22px] font-bold leading-7 text-text">{name}</h1>
          {/* Real: only rendered on this layout at all because verifiedCategory is set. */}
          <VerificationBadgeIcon className="size-[18px] shrink-0 text-accent" aria-hidden="true" />
          <span className="sr-only">Verified writer</span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-text-muted">
          {location && (
            <span className="inline-flex items-center gap-1">
              <MapPinIcon className="size-3" aria-hidden="true" />
              {location}
            </span>
          )}
          {location && <span className="h-3 w-px bg-border" aria-hidden="true" />}
          <span className={`inline-flex items-center gap-1.5 font-medium ${isOnline ? "text-online" : "text-text-muted"}`}>
            <span className={`size-1.5 rounded-full ${isOnline ? "bg-online" : "bg-text-muted"}`} />
            {activityText}
          </span>
        </div>

        <p className="mt-4 text-sm leading-[21px] text-body">{bio || "No bio yet."}</p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          {/* !w-full: FollowButton's default is a fixed w-[110px]; the
              important modifier is the reliable way to widen it to the
              grid cell without touching its other call sites. */}
          <FollowButton userId={userId} initiallyFollowing={isFollowing} className="!w-full" />
          <MessageButton
            userId={userId}
            name={name}
            image={image}
            profileHref={`/id/${code}`}
            className="h-10 w-full text-sm"
          />
        </div>

        <div className="mt-6 flex" role="tablist" aria-label="Profile sections">
          {tabs.map((tab) => {
            const isActive = tab === activeTab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab)}
                className="flex flex-1 flex-col items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className={`text-sm ${isActive ? "font-bold text-accent" : "font-semibold text-text-muted"}`}>
                  {tab}
                </span>
                <span
                  className={`h-0.5 w-6 rounded-full ${isActive ? "bg-accent" : "bg-transparent"}`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div className="mt-5">
          {activeTab === "Articles" &&
            (posts.length > 0 ? (
              <div className="flex flex-col gap-4">
                {posts.map((post) => (
                  <Link
                    key={post.id}
                    href={`/p/${post.id}`}
                    className="flex flex-col gap-3 overflow-hidden rounded-card border border-border bg-chrome p-4 focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {post.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
                      <img
                        src={post.thumbnailUrl}
                        alt=""
                        className="h-[180px] w-full rounded-[12px] object-cover"
                      />
                    ) : (
                      <div className="flex h-[180px] w-full items-center justify-center rounded-[12px] bg-surface">
                        <OpenBookIcon className="size-10 text-text-muted/40" aria-hidden="true" />
                      </div>
                    )}
                    <h2 className="text-lg font-bold leading-[1.25] text-text">{post.title}</h2>
                    {post.excerpt && (
                      <p className="line-clamp-2 text-sm leading-[21px] text-text-muted">{post.excerpt}</p>
                    )}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-text-muted">No articles published yet.</p>
            ))}

          {activeTab === "Series" && (
            <p className="py-10 text-center text-sm text-text-muted">
              Series aren&apos;t available yet.
            </p>
          )}

          {activeTab === "Services" && (
            <p className="py-10 text-center text-sm text-text-muted">
              Services aren&apos;t available yet.
            </p>
          )}

          {activeTab === "About" && (
            <div className="flex flex-col gap-4 text-sm leading-[21px]">
              <div>
                <h2 className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">Bio</h2>
                <p className="mt-1 text-body">{bio || "No bio yet."}</p>
              </div>
              <div>
                <h2 className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">Location</h2>
                <p className="mt-1 text-body">{location || "No location set."}</p>
              </div>
              <div>
                <h2 className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">Joined</h2>
                <p className="mt-1 text-body">{joinedLabel}</p>
              </div>
            </div>
          )}
        </div>
      </main>
      <MobileBottomNav profileHref={`/id/${code}`} />
    </div>
  );
}
