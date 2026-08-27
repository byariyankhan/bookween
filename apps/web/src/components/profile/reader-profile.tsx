"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { Navbar } from "@/components/navigation/navbar";
import { ProfileFieldSheet, type ProfileEditField } from "@/components/profile/profile-field-sheet";
import {
  ReadingActivityCard,
  type ReadingActivityStats,
} from "@/components/profile/reading-activity-card";
import { FriendButton, type FriendStatus } from "@/components/relationships/friend-button";
import { MessageButton } from "@/components/relationships/message-button";
import { ArrowLeftIcon, MapPinIcon, ShareNodesIcon } from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { interestLabel } from "@/lib/reading-interests";

// The profile every account has until it is approved as a writer.
//
// Figma 04.03 (My Profile — Reader, 711:2) and 04.05 (Reader Profile —
// Visitor View, 368:4). They are one screen with two differences, so they
// are one component: the owner's header reads "My Profile" and carries no
// action buttons, a visitor's reads the person's name and carries Add
// Friend + Message. Everything below — photo, name, place, activity, bio,
// interests, reading activity — is identical in both frames.
//
// ONE component for both breakpoints too (docs/design/RESPONSIVE_RULES.md).
// The one thing that genuinely differs is the page chrome: a phone gets the
// compact header and the bottom tab bar, a desktop gets the site navbar.
export function ReaderProfile({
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
  readingStats: ReadingActivityStats;
}) {
  const router = useRouter();
  // Tap-to-edit: which of the owner's own fields is open (photo / bio /
  // location). There is no separate "Edit Profile" button by the founder's
  // direction — you tap the thing you want to change.
  const [editingField, setEditingField] = useState<ProfileEditField | null>(null);
  const { toast, showToast } = useToast();

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  }

  async function shareProfile() {
    const url = window.location.href;
    // Branched on what the browser can do, not on how wide it is: a phone
    // gets its OS share sheet, anything else copies the link and says so.
    if (navigator.share) {
      await navigator.share({ title: name, text: `${name} on Bookween`, url });
      return;
    }
    await navigator.clipboard?.writeText(url);
    showToast("Profile link copied");
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-24 text-text md:pb-0">
      <header className="flex h-14 items-center border-b border-border bg-canvas px-5 md:hidden">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className="-ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-6" aria-hidden="true" />
        </button>
        {/* The frames title this "My Profile" for the owner and the person's
            name for a visitor — the same screen answering "whose is this". */}
        <p className="ml-3 min-w-0 flex-1 truncate text-base font-bold text-text">
          {isOwnProfile ? "My Profile" : name}
        </p>
        <button
          type="button"
          aria-label="Share profile"
          onClick={() => void shareProfile()}
          className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ShareNodesIcon className="size-[22px]" aria-hidden="true" />
        </button>
      </header>

      <div className="hidden md:block">
        <Navbar />
      </div>

      <main className="flex flex-col gap-2.5 px-5 py-4 md:mx-auto md:w-full md:max-w-[900px] md:gap-4 md:px-6 md:pb-20 md:pt-8">
        {isOwnProfile ? (
          <button
            type="button"
            aria-label="Update or remove profile photo"
            onClick={() => setEditingField("photo")}
            className="w-fit rounded-full focus-visible:ring-2 focus-visible:ring-accent"
          >
            <UserAvatar
              name={name}
              image={image}
              isOnline={isOnline}
              indicatorSize="profile"
              className="size-20 border-2 border-border text-[28px] md:size-[104px] md:text-4xl"
            />
          </button>
        ) : (
          <UserAvatar
            name={name}
            image={image}
            isOnline={isOnline}
            indicatorSize="profile"
            className="size-20 border-2 border-border text-[28px] md:size-[104px] md:text-4xl"
          />
        )}

        <h1 className="text-[22px] font-bold leading-tight text-text md:text-[28px]">{name}</h1>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-muted">
          {isOwnProfile ? (
            <button
              type="button"
              aria-label="Edit or remove location"
              onClick={() => setEditingField("location")}
              className="inline-flex items-center gap-1 hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
            >
              <MapPinIcon className="size-3" aria-hidden="true" />
              {location || <span className="italic">Add location</span>}
            </button>
          ) : (
            location && (
              <span className="inline-flex items-center gap-1">
                <MapPinIcon className="size-3" aria-hidden="true" />
                {location}
              </span>
            )
          )}
          {(location || isOwnProfile) && (
            <span className="h-3 w-px bg-border" aria-hidden="true" />
          )}
          <span
            className={`inline-flex items-center gap-[5px] font-medium ${
              isOnline ? "text-online" : "text-text-muted"
            }`}
          >
            <span
              className={`size-1.5 rounded-full ${isOnline ? "bg-online" : "bg-text-muted"}`}
              aria-hidden="true"
            />
            {activityText}
          </span>
        </div>

        {isOwnProfile ? (
          <button
            type="button"
            aria-label="Edit or remove bio"
            onClick={() => setEditingField("bio")}
            className="block w-full text-left text-sm leading-[1.5] text-body focus-visible:ring-2 focus-visible:ring-accent md:max-w-[640px]"
          >
            {bio || <span className="italic text-text-muted">Add a bio</span>}
          </button>
        ) : (
          <p className="text-sm leading-[1.5] text-body md:max-w-[640px]">{bio || "No bio yet."}</p>
        )}

        {/* Visitors only: on your own profile these would act on yourself.
            Anyone may send a READER a friend request — the blocked direction
            is requests to writers, and the writer profile simply never
            renders this button. */}
        {!isOwnProfile && (
          <div className="mt-1.5 grid grid-cols-2 gap-3 md:max-w-[420px]">
            <FriendButton
              userId={userId}
              name={name}
              image={image}
              initialStatus={friendStatus}
              className="w-full"
            />
            <MessageButton
              userId={userId}
              name={name}
              image={image}
              profileHref={`/id/${code}`}
              tone="accent"
              className="h-10 w-full text-sm"
            />
          </div>
        )}

        <section className="mt-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.45px] text-text-muted">
            Interests
          </h2>
          {interests.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Reading interests">
              {interests.map((topic) => (
                <span
                  key={topic}
                  className="rounded-[14px] border border-border bg-card px-[11px] py-1.5 text-xs font-medium text-text"
                >
                  {interestLabel(topic)}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[13px] text-text-muted">
              {isOwnProfile
                ? "No interests added yet — add some in Settings."
                : "No interests added yet."}
            </p>
          )}
        </section>

        <div className="mt-1.5">
          <ReadingActivityCard stats={readingStats} />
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
      <Toast message={toast} />
    </div>
  );
}
