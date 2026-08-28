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
// Figma 04.03 (My Profile — Reader) and 04.05 (Reader Profile — Visitor
// View): mobile 711:2 / 368:4, desktop 909:325 / 442:27. Four frames, one
// screen — and the desktop pair proves it outright, because their columns
// are byte-identical (1100 wide at x=410 in a 1920 canvas) and the owner
// frame's own `actions` layer is marked hidden rather than redrawn. The
// only real difference is the title: "My Profile" against the person's
// name. Everything below — photo, name, place, activity, bio, interests,
// reading activity — is the same block list in all four.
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
      <div className="hidden md:block">
        <Navbar />
      </div>

      {/* One title row, not two. The desktop frame draws the same back /
          title / share row the phone does, only inside the 1100px column
          instead of as a full-width bar — so this is the same element with
          its chrome dropped at md, rather than a second copy behind a
          breakpoint. The Navbar sits above it in the DOM so the desktop
          order comes out right; below md that div is hidden and this is
          the first thing on the page, exactly as before. */}
      <header className="flex h-14 items-center border-b border-border bg-canvas px-5 md:mx-auto md:mt-8 md:h-[60px] md:w-full md:max-w-[1148px] md:border-0 md:px-6 md:py-0">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className="tap-target -ml-1 flex size-8 items-center justify-center rounded-full text-text hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent md:ml-0 md:size-11"
        >
          <ArrowLeftIcon className="size-6 md:size-[18px]" aria-hidden="true" />
        </button>
        {/* The frames title this "My Profile" for the owner and the person's
            name for a visitor — the same screen answering "whose is this".
            The desktop visitor frame draws no title at all. Kept: the name
            is the answer to "whose profile is this", and a screen should
            not answer that on a phone and stay silent on a laptop. */}
        <p className="ml-3 min-w-0 flex-1 truncate text-base font-bold text-text md:ml-0 md:text-center md:text-xl">
          {isOwnProfile ? "My Profile" : name}
        </p>
        <button
          type="button"
          aria-label="Share profile"
          onClick={() => void shareProfile()}
          className="tap-target flex size-8 items-center justify-center rounded-full text-text hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent md:size-11"
        >
          <ShareNodesIcon className="size-[22px] md:size-[18px]" aria-hidden="true" />
        </button>
      </header>

      <main className="flex flex-col gap-2.5 px-5 py-4 md:mx-auto md:w-full md:max-w-[1148px] md:gap-6 md:px-6 md:pb-20 md:pt-6">
        {/* 909:364: at desktop the photo sits BESIDE the details (160px
            avatar, 16px gap) with the visitor's actions closing the same
            row at the right edge. On a phone the frames stack them, so this
            is one flex container that changes direction — not two trees. */}
        <div className="flex flex-col gap-2.5 md:flex-row md:items-start md:gap-4">
          {isOwnProfile ? (
            <button
              type="button"
              aria-label="Update or remove profile photo"
              onClick={() => setEditingField("photo")}
              className="w-fit shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-accent"
            >
              <UserAvatar
                name={name}
                image={image}
                isOnline={isOnline}
                indicatorSize="profile"
                className="size-20 border-2 border-border text-[28px] md:size-40 md:text-5xl"
              />
            </button>
          ) : (
            <UserAvatar
              name={name}
              image={image}
              isOnline={isOnline}
              indicatorSize="profile"
              className="size-20 shrink-0 border-2 border-border text-[28px] md:size-40 md:text-5xl"
            />
          )}

          {/* Name, place, activity and bio are one block beside the photo at
              desktop, stacked under it on a phone. */}
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 md:self-center">
            <h1 className="text-[22px] font-bold leading-tight text-text md:text-[36px]">{name}</h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-muted md:text-sm">
              {isOwnProfile ? (
                <button
                  type="button"
                  aria-label="Edit or remove location"
                  onClick={() => setEditingField("location")}
                  className="inline-flex items-center gap-1 hover:text-text focus-visible:ring-2 focus-visible:ring-accent md:gap-1.5"
                >
                  <MapPinIcon className="size-3 md:size-4" aria-hidden="true" />
                  {location || <span className="italic">Add location</span>}
                </button>
              ) : (
                location && (
                  <span className="inline-flex items-center gap-1 md:gap-1.5">
                    <MapPinIcon className="size-3 md:size-4" aria-hidden="true" />
                    {location}
                  </span>
                )
              )}
              {(location || isOwnProfile) && (
                <span className="h-3 w-px bg-border md:hidden" aria-hidden="true" />
              )}
              <span
                className={`inline-flex items-center gap-[5px] font-medium md:gap-2 md:rounded-pill md:bg-surface md:px-3 md:py-1.5 md:text-[13px] ${
                  isOnline ? "text-online" : "text-text-muted"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full md:size-2 ${isOnline ? "bg-online" : "bg-text-muted"}`}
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
                className="block w-full text-left text-sm leading-[1.5] text-body focus-visible:ring-2 focus-visible:ring-accent md:text-base md:leading-relaxed"
              >
                {bio || <span className="italic text-text-muted">Add a bio</span>}
              </button>
            ) : (
              <p className="text-sm leading-[1.5] text-body md:text-base md:leading-relaxed">
                {bio || "No bio yet."}
              </p>
            )}
          </div>

          {/* Visitors only: on your own profile these would act on yourself.
              Anyone may send a READER a friend request — the blocked direction
              is requests to writers, and the writer profile simply never
              renders this button. The owner frame marks this layer hidden
              rather than redrawing the screen without it, which is the whole
              reason owner and visitor are one component.

              442:27 closes the row with them at the right edge (141 + 127 at
              x=816); on a phone they stay a full-width two-up grid under the
              bio. */}
          {!isOwnProfile && (
            <div className="mt-1.5 grid grid-cols-2 gap-3 md:mt-0 md:flex md:shrink-0 md:self-center">
              <FriendButton
                userId={userId}
                name={name}
                image={image}
                initialStatus={friendStatus}
                className="w-full md:w-[141px]"
              />
              <MessageButton
                userId={userId}
                name={name}
                image={image}
                profileHref={`/id/${code}`}
                tone="accent"
                className="h-10 w-full text-sm md:w-[127px]"
              />
            </div>
          )}
        </div>

        <section className="mt-1.5 md:mt-0">
          <h2 className="text-xs font-semibold uppercase tracking-[0.45px] text-text-muted md:text-[13px]">
            Interests
          </h2>
          {interests.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2 md:mt-4 md:gap-3" aria-label="Reading interests">
              {interests.map((topic) => (
                <span
                  key={topic}
                  className="rounded-card border border-border bg-card px-[11px] py-1.5 text-xs font-medium text-text md:rounded-xl md:px-4 md:py-2.5 md:text-sm"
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

        <div className="mt-1.5 md:mt-0">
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
