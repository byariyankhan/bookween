"use client";

import Link from "next/link";
import { useState } from "react";
import { FriendButton } from "@/components/relationships/friend-button";
import { MessageButton } from "@/components/relationships/message-button";
import { ProfileFieldSheet, type ProfileEditField } from "@/components/profile/profile-field-sheet";
import { Navbar } from "@/components/navigation/navbar";
import {
  ArrowLeftIcon,
  ClockIcon,
  MapPinIcon,
  OpenBookIcon,
  ShareNodesIcon,
} from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { interestLabel } from "@/lib/reading-interests";
import type { FriendStatus } from "@/server/friends";

// The desktop Reader profile, from the Figma desktop-reader-profile frame
// (442:27): standard navbar, an 1100px column — back/share row, 160px
// avatar beside name (36px), location + activity pill and bio, with
// Add Friend + Message on the right; then INTERESTS chips and the
// READING ACTIVITY section (This Month / Lifetime, 52px figures, reading-
// days footer). Same real data and rules as the mobile reader profile —
// reading activity is deliberately public.
export function DesktopReaderProfile({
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
  readingStats: {
    thisMonth: { articlesRead: number; avgMinutes: number };
    lifetime: { articlesRead: number; avgMinutes: number };
    readingDaysThisMonth: number;
  };
}) {
  const [editingField, setEditingField] = useState<ProfileEditField | null>(null);
  const { toast, showToast } = useToast();

  // Desktop share is copy-the-link with visible feedback — the OS share
  // sheet is a mobile pattern, and the old silent clipboard fallback gave
  // no sign anything happened (founder report).
  async function shareProfile() {
    await navigator.clipboard?.writeText(window.location.href);
    showToast("Profile link copied");
  }

  const statGroups = [
    { label: "THIS MONTH", stats: readingStats.thisMonth },
    { label: "LIFETIME", stats: readingStats.lifetime },
  ];

  return (
    <div className="hidden min-h-screen bg-canvas text-text md:block">
      <Navbar />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-6 pb-20 pt-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Go back"
            className="flex size-11 items-center justify-center rounded-[22px] border border-border bg-surface text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeftIcon className="size-[18px]" aria-hidden="true" />
          </Link>
          <button
            type="button"
            aria-label="Share profile"
            onClick={() => void shareProfile()}
            className="flex size-11 items-center justify-center rounded-[22px] border border-border bg-surface text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ShareNodesIcon className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-8">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            {/* Owner tap-to-edit, same convention as the mobile profile:
                photo, bio, and location open the shared field sheet, which
                centers as a modal at this breakpoint. */}
            {isOwnProfile ? (
              <button
                type="button"
                aria-label="Update or remove profile photo"
                onClick={() => setEditingField("photo")}
                className="shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-accent"
              >
                <UserAvatar
                  name={name}
                  image={image}
                  className="size-40 border-4 border-surface text-5xl"
                  isOnline={isOnline}
                  indicatorSize="profile"
                />
              </button>
            ) : (
              <UserAvatar
                name={name}
                image={image}
                className="size-40 shrink-0 border-4 border-surface text-5xl"
                isOnline={isOnline}
                indicatorSize="profile"
              />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <h1 className="text-4xl font-bold leading-tight">{name}</h1>
              <div className="flex items-center gap-3">
                {isOwnProfile ? (
                  <button
                    type="button"
                    aria-label="Edit or remove location"
                    onClick={() => setEditingField("location")}
                    className="flex items-center gap-1.5 text-sm text-text-muted hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <MapPinIcon className="size-4" aria-hidden="true" />
                    {location || <span className="italic">Add location</span>}
                  </button>
                ) : (
                  location && (
                    <span className="flex items-center gap-1.5 text-sm text-text-muted">
                      <MapPinIcon className="size-4" aria-hidden="true" />
                      {location}
                    </span>
                  )
                )}
                <span
                  className={`flex items-center gap-2 rounded-pill px-3 py-1.5 text-[13px] font-semibold ${
                    isOnline ? "bg-accent/10 text-accent" : "bg-white/[0.06] text-text-muted"
                  }`}
                >
                  <span
                    className={`size-2 rounded ${isOnline ? "bg-accent" : "bg-text-muted"}`}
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
                  className="block max-w-[560px] text-left text-base leading-[1.6] text-body focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {bio || <span className="italic text-text-muted">Add a bio</span>}
                </button>
              ) : (
                bio && <p className="max-w-[560px] text-base leading-[1.6] text-body">{bio}</p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-4 py-3">
            <FriendButton
              userId={userId}
              initialStatus={friendStatus}
              name={name}
              image={image}
            />
            <MessageButton
              userId={userId}
              name={name}
              image={image}
              profileHref={`/id/${code}`}
              className="!h-10 !w-auto px-7"
            />
          </div>
        </div>

        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold uppercase tracking-wide text-[#8e96a5]">Interests</h2>
          {interests.length > 0 ? (
            <div className="flex flex-wrap gap-3" aria-label="Reading interests">
              {interests.map((topic) => (
                <span
                  key={topic}
                  className="rounded-xl border border-accent bg-accent/20 px-4 py-2.5 text-[15px] font-medium text-accent"
                >
                  {interestLabel(topic)}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-text-muted">No interests added yet.</p>
          )}
        </section>

        <section className="flex flex-col gap-6">
          <h2 className="text-base font-semibold uppercase tracking-wide text-[#8e96a5]">
            Reading Activity
          </h2>
          <div className="flex flex-wrap gap-x-20 gap-y-8">
            {statGroups.map((group) => (
              <div key={group.label} className="flex flex-col gap-3">
                <p className="text-base font-semibold text-accent">{group.label}</p>
                <div className="flex items-baseline gap-8">
                  <div className="flex items-center gap-2">
                    <OpenBookIcon className="size-9 text-accent" aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <p className="text-[52px] font-bold leading-none">{group.stats.articlesRead}</p>
                      <p className="text-[15px] text-[#8e96a5]">articles read</p>
                    </div>
                  </div>
                  <span className="h-[52px] w-px bg-border" aria-hidden="true" />
                  <div className="flex items-center gap-2">
                    <ClockIcon className="size-9 text-accent" aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <p className="text-[52px] font-bold leading-none">
                        {group.stats.avgMinutes.toFixed(1)} <span className="text-2xl">min</span>
                      </p>
                      <p className="text-[15px] text-[#8e96a5]">avg reading time</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-3">
            <span className="h-px w-full bg-border" aria-hidden="true" />
            <p className="text-[15px] text-[#8e96a5]">
              📖 {readingStats.readingDaysThisMonth} reading{" "}
              {readingStats.readingDaysThisMonth === 1 ? "day" : "days"} this month
            </p>
          </div>
        </section>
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
      <Toast message={toast} />
    </div>
  );
}
