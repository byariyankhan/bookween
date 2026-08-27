"use client";

import { interestLabel } from "@/lib/reading-interests";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProfileFieldSheet, type ProfileEditField } from "@/components/profile/profile-field-sheet";
import { FriendButton, type FriendStatus } from "@/components/relationships/friend-button";
import { MessageButton } from "@/components/relationships/message-button";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { ArrowLeftIcon, ClockIcon, MapPinIcon, OpenBookIcon, ShareNodesIcon } from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";

// The default profile for every account that hasn't been approved as an
// author yet — see the "regular-user-profile.svg" reference. Everyone
// starts here; a distinct Author-style profile (Follow, Message,
// Articles/About tabs — still `mobile-writer-profile.tsx`'s old shape)
// only applies once a real author-verification/role system exists. Until
// then this is the one mobile profile view for every account.
export function MobileReaderProfile({
  userId,
  name,
  image,
  code,
  bio,
  location,
  countryCode,
  regionCode,
  activityText,
  isOnline,
  interests,
  isOwnProfile,
  friendStatus,
  readingStats,
}: {
  userId: string;
  name: string;
  image: string | null;
  code: string;
  bio: string | null;
  location: string | null;
  countryCode: string | null;
  regionCode: string | null;
  activityText: string;
  isOnline: boolean;
  interests: string[];
  isOwnProfile: boolean;
  friendStatus: FriendStatus;
  // Deliberately public — shown on every profile, not just the owner's own
  // (see the page-level comment for why: encouraging reading by letting
  // friends see and compare activity is the point).
  readingStats: {
    thisMonth: { articlesRead: number; avgMinutes: number };
    lifetime: { articlesRead: number; avgMinutes: number };
    readingDaysThisMonth: number;
  };
}) {
  const router = useRouter();
  // Tap-to-edit: which of the owner's own fields is being edited (photo /
  // bio / location) — opened by tapping that element on your own profile,
  // per the founder's direction (no separate "Edit Profile" button).
  const [editingField, setEditingField] = useState<ProfileEditField | null>(null);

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
        {/* Owner tap-to-edit: on your own profile, tapping the photo, bio,
            or location opens that field's own Update/Remove sheet. Visitors
            get the plain elements. */}
        {isOwnProfile ? (
          <button
            type="button"
            aria-label="Update or remove profile photo"
            onClick={() => setEditingField("photo")}
            className="rounded-full focus-visible:ring-2 focus-visible:ring-accent"
          >
            <UserAvatar name={name} image={image} isOnline={isOnline} indicatorSize="profile" className="size-20 text-xl" />
          </button>
        ) : (
          <UserAvatar name={name} image={image} isOnline={isOnline} indicatorSize="profile" className="size-20 text-xl" />
        )}

        <h1 className="mt-7 text-[23px] font-bold leading-7 text-text">{name}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-text-muted">
          {isOwnProfile ? (
            <button
              type="button"
              aria-label="Edit or remove location"
              onClick={() => setEditingField("location")}
              className="inline-flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-accent"
            >
              <MapPinIcon className="size-3.5" aria-hidden="true" />
              {location || <span className="italic">Add location</span>}
            </button>
          ) : (
            location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPinIcon className="size-3.5" aria-hidden="true" />
                {location}
              </span>
            )
          )}
          {(location || isOwnProfile) && <span className="h-3.5 w-px bg-border" aria-hidden="true" />}
          <span className={`inline-flex items-center gap-1.5 ${isOnline ? "text-online" : "text-text-muted"}`}>
            <span className={`size-1.5 rounded-full ${isOnline ? "bg-online" : "bg-text-muted"}`} />
            {activityText}
          </span>
        </div>

        {isOwnProfile ? (
          <button
            type="button"
            aria-label="Edit or remove bio"
            onClick={() => setEditingField("bio")}
            className="mt-4 block w-full text-left text-[14px] leading-5 text-body focus-visible:ring-2 focus-visible:ring-accent"
          >
            {bio || <span className="italic text-text-muted">Add a bio</span>}
          </button>
        ) : (
          <p className="mt-4 text-[14px] leading-5 text-body">{bio || "No bio yet."}</p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          {/* Anyone (reader or writer) may send a reader a friend request
              — the blocked direction is requests TO writers, and writer
              profiles simply never render this button. */}
          <FriendButton userId={userId} name={name} image={image} initialStatus={friendStatus} className="w-full" />
          <MessageButton
            userId={userId}
            name={name}
            image={image}
            profileHref={`/id/${code}`}
            className="h-10 w-full text-sm"
          />
        </div>

        <div className="mt-5">
          <h2 className="text-[15px] font-bold text-text">Interests</h2>
          {interests.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Reading interests">
              {interests.map((topic) => (
                <span
                  key={topic}
                  className="rounded-pill border border-accent/60 bg-accent/10 px-3 py-1.5 text-[12px] font-medium text-accent"
                >
                  {interestLabel(topic)}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[13px] text-text-muted">
              {isOwnProfile ? "No interests added yet — add some in Settings." : "No interests added yet."}
            </p>
          )}
        </div>

        <div className="mt-5">
          <h2 className="text-[15px] font-bold text-text">Reading Activity</h2>

          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
            This Month
          </p>
          <ReadingActivityCard
            leftValue={String(readingStats.thisMonth.articlesRead)}
            leftLabel="articles read"
            rightValue={formatAvgMinutes(readingStats.thisMonth.avgMinutes)}
            rightLabel="avg reading time"
          />

          <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
            Lifetime
          </p>
          <ReadingActivityCard
            leftValue={String(readingStats.lifetime.articlesRead)}
            leftLabel="articles read"
            rightValue={formatAvgMinutes(readingStats.lifetime.avgMinutes)}
            rightLabel="avg reading time"
          />

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-text-muted">
            <OpenBookIcon className="size-3.5" aria-hidden="true" />
            {readingStats.readingDaysThisMonth} reading day
            {readingStats.readingDaysThisMonth === 1 ? "" : "s"} this month
          </p>
        </div>
      </main>

      {editingField && (
        <ProfileFieldSheet
          field={editingField}
          name={name}
          image={image}
          initialBio={bio}
          initialCountryCode={countryCode}
          initialRegionCode={regionCode}
          onClose={() => setEditingField(null)}
        />
      )}

      <MobileBottomNav profileHref={`/id/${code}`} />
    </div>
  );
}

function formatAvgMinutes(minutes: number) {
  return minutes > 0 ? `${minutes.toFixed(1)} min` : "—";
}

function ReadingActivityCard({
  leftValue,
  leftLabel,
  rightValue,
  rightLabel,
}: {
  leftValue: string;
  leftLabel: string;
  rightValue: string;
  rightLabel: string;
}) {
  return (
    <div className="mt-2 flex h-[62px] items-center gap-3 rounded-card border border-border/60 bg-surface px-4">
      <OpenBookIcon className="size-5 shrink-0 text-accent" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-text">{leftValue}</p>
        <p className="truncate text-[11px] text-text-muted">{leftLabel}</p>
      </div>
      <span className="h-8 w-px shrink-0 bg-border" aria-hidden="true" />
      <ClockIcon className="size-5 shrink-0 text-accent" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-text">{rightValue}</p>
        <p className="truncate text-[11px] text-text-muted">{rightLabel}</p>
      </div>
    </div>
  );
}
