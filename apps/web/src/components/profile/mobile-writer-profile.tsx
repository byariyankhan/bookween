"use client";

import { useRouter } from "next/navigation";
import { FollowButton } from "@/components/profile/follow-button";
import { MessageButton } from "@/components/profile/message-button";
import { ProfileTabs } from "@/components/profile/profile-tabs";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { ArrowLeftIcon, MapPinIcon, ShareNodesIcon } from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import type { PostPreview } from "@/lib/types";

export function MobileWriterProfile({
  userId,
  name,
  image,
  code,
  bio,
  location,
  activityText,
  isOnline,
  posts,
  followerCount,
  followingCount,
  isFollowing,
  joinedLabel,
}: {
  userId: string;
  name: string;
  image: string | null;
  code: string;
  bio: string | null;
  location: string | null;
  activityText: string;
  isOnline: boolean;
  posts: PostPreview[];
  followerCount: string;
  followingCount: string;
  isFollowing: boolean;
  joinedLabel: string;
}) {
  const router = useRouter();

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
        <p className="ml-3 min-w-0 flex-1 truncate text-sm font-semibold text-text">{name}</p>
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
        <UserAvatar
          name={name}
          image={image}
          isOnline={isOnline}
          indicatorSize="profile"
          className="size-20 text-xl"
        />

        <h1 className="mt-7 flex items-center gap-2 text-[23px] font-bold leading-7 text-text">
          {name}
          {/* The verification model is not public yet; preserve this slot so a real badge does not shift the layout. */}
          <span className="hidden" aria-hidden="true" />
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-text-muted">
          {location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon className="size-3.5" aria-hidden="true" />
              {location}
            </span>
          )}
          {location && <span className="h-3.5 w-px bg-border" aria-hidden="true" />}
          <span className={`inline-flex items-center gap-1.5 ${isOnline ? "text-online" : "text-text-muted"}`}>
            <span className={`size-1.5 rounded-full ${isOnline ? "bg-online" : "bg-text-muted"}`} />
            {activityText}
          </span>
        </div>

        <p className="mt-4 text-[14px] leading-5 text-body">{bio || "No bio yet."}</p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <FollowButton
            userId={userId}
            initiallyFollowing={isFollowing}
            className="h-10 w-full text-sm"
          />
          <MessageButton
            userId={userId}
            name={name}
            image={image}
            profileHref={`/id/${code}`}
            className="h-10 w-full text-sm"
          />
        </div>

        <dl className="mt-4 grid grid-cols-3 rounded-card bg-surface py-3">
          <ProfileStat value={String(posts.length)} label="Articles" />
          <ProfileStat value={formatProfileCount(followerCount)} label="Followers" bordered />
          <ProfileStat value={formatProfileCount(followingCount)} label="Following" bordered />
        </dl>

        <ProfileTabs
          name={name}
          bio={bio}
          location={location}
          joinedLabel={joinedLabel}
          posts={posts}
          profileUserId={userId}
        />
      </main>
      <MobileBottomNav profileHref={`/id/${code}`} />
    </div>
  );
}

function ProfileStat({ value, label, bordered = false }: { value: string; label: string; bordered?: boolean }) {
  return (
    <div className={`text-center ${bordered ? "border-l border-border" : ""}`}>
      <dd className="text-lg font-bold leading-5 text-text">{value}</dd>
      <dt className="mt-1 text-[11px] leading-3 text-text-muted">{label}</dt>
    </div>
  );
}

function formatProfileCount(value: string) {
  const count = Number(value);
  if (!Number.isFinite(count) || count < 1_000) return value;
  return `${Number((count / 1_000).toFixed(1))}K`;
}
