"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { Navbar } from "@/components/navigation/navbar";
import { ProfileFieldSheet, type ProfileEditField } from "@/components/profile/profile-field-sheet";
import { FriendButton, type FriendStatus } from "@/components/relationships/friend-button";
import { MessageButton } from "@/components/relationships/message-button";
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

// The profile every account has until it is approved as a writer.
//
// ONE component for both breakpoints (docs/design/RESPONSIVE_RULES.md).
// This replaced `mobile-reader-profile.tsx` and `desktop-reader-profile.tsx`,
// which showed the identical nine things — photo, name, place, activity,
// bio, Add Friend, Message, interests, reading activity — in 536 lines
// across two files, both rendered into the HTML with one hidden by CSS.
// Every visitor downloaded both, and on 2026-08-27 two changes (the
// structured-location props and the member badge) each had to be made four
// times across this pair and the writer pair.
//
// The one thing that genuinely differs is the page chrome, and it stays
// different: a phone gets a compact header and the bottom tab bar, a
// desktop gets the site navbar. Different elements, not one thing resized —
// which is exactly the case the rule says to split.
//
// Reading activity is deliberately PUBLIC, on every profile rather than
// only your own: the founder's reason is that letting friends see and
// compare what they read is the point of showing it at all.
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
  readingStats: {
    thisMonth: { articlesRead: number; avgMinutes: number };
    lifetime: { articlesRead: number; avgMinutes: number };
    readingDaysThisMonth: number;
  };
}) {
  const router = useRouter();
  // Tap-to-edit: which of the owner's own fields is open (photo / bio /
  // location). There is no separate "Edit Profile" button by the founder's
  // direction — you tap the thing you want to change.
  const [editingField, setEditingField] = useState<ProfileEditField | null>(null);
  const { toast, showToast } = useToast();

  function goBack() {
    // History-aware on both breakpoints now. The desktop version used to be
    // a plain link home, which threw away where the visitor came from.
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
    // The old desktop-only path copied silently, which looked like nothing
    // had happened (founder report).
    if (navigator.share) {
      await navigator.share({ title: name, text: `${name} on Bookween`, url });
      return;
    }
    await navigator.clipboard?.writeText(url);
    showToast("Profile link copied");
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-24 text-text md:pb-0">
      <header className="flex h-14 items-center border-b border-border bg-chrome px-5 md:hidden">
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

      <div className="hidden md:block">
        <Navbar />
      </div>

      <main className="px-5 pt-6 md:mx-auto md:w-full md:max-w-[1100px] md:px-6 md:pb-20 md:pt-4">
        {/* Desktop's own back/share row. On a phone these live in the
            header above, so this would be the same two controls twice. */}
        <div className="mb-6 hidden items-center justify-between md:flex">
          <button
            type="button"
            aria-label="Go back"
            onClick={goBack}
            className="flex size-11 items-center justify-center rounded-[22px] border border-border bg-surface text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeftIcon className="size-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Share profile"
            onClick={() => void shareProfile()}
            className="flex size-11 items-center justify-center rounded-[22px] border border-border bg-surface text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ShareNodesIcon className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        <div className="md:flex md:items-center md:justify-between md:gap-8">
          <div className="md:flex md:min-w-0 md:flex-1 md:items-center md:gap-4">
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
                  isOnline={isOnline}
                  indicatorSize="profile"
                  className="size-20 text-xl md:size-40 md:border-4 md:border-surface md:text-5xl"
                />
              </button>
            ) : (
              <UserAvatar
                name={name}
                image={image}
                isOnline={isOnline}
                indicatorSize="profile"
                className="size-20 shrink-0 text-xl md:size-40 md:border-4 md:border-surface md:text-5xl"
              />
            )}

            <div className="md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-2.5">
              <h1 className="mt-7 text-[23px] font-bold leading-7 text-text md:mt-0 md:text-4xl md:leading-tight">
                {name}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-text-muted md:mt-0 md:text-sm">
                {isOwnProfile ? (
                  <button
                    type="button"
                    aria-label="Edit or remove location"
                    onClick={() => setEditingField("location")}
                    className="inline-flex items-center gap-1.5 hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <MapPinIcon className="size-3.5 md:size-4" aria-hidden="true" />
                    {location || <span className="italic">Add location</span>}
                  </button>
                ) : (
                  location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPinIcon className="size-3.5 md:size-4" aria-hidden="true" />
                      {location}
                    </span>
                  )
                )}
                {(location || isOwnProfile) && (
                  <span className="h-3.5 w-px bg-border md:hidden" aria-hidden="true" />
                )}
                <span
                  className={`inline-flex items-center gap-1.5 md:gap-2 md:rounded-pill md:px-3 md:py-1.5 md:text-[13px] md:font-semibold ${
                    isOnline
                      ? "text-online md:bg-accent/10 md:text-accent"
                      : "text-text-muted md:bg-white/[0.06]"
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full md:size-2 ${isOnline ? "bg-online md:bg-accent" : "bg-text-muted"}`}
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
                  className="mt-4 block w-full text-left text-[14px] leading-5 text-body focus-visible:ring-2 focus-visible:ring-accent md:mt-0 md:max-w-[560px] md:text-base md:leading-[1.6]"
                >
                  {bio || <span className="italic text-text-muted">Add a bio</span>}
                </button>
              ) : (
                <p className="mt-4 text-[14px] leading-5 text-body md:mt-0 md:max-w-[560px] md:text-base md:leading-[1.6]">
                  {bio || "No bio yet."}
                </p>
              )}
            </div>
          </div>

          {/* Anyone may send a READER a friend request. The blocked
              direction is requests to writers, and the writer profile
              simply never renders this button. */}
          <div className="mt-4 grid grid-cols-2 gap-2 md:mt-0 md:flex md:shrink-0 md:items-center md:gap-4 md:py-3">
            <FriendButton
              userId={userId}
              name={name}
              image={image}
              initialStatus={friendStatus}
              className="w-full md:w-auto"
            />
            <MessageButton
              userId={userId}
              name={name}
              image={image}
              profileHref={`/id/${code}`}
              className="h-10 w-full text-sm md:!w-auto md:px-7"
            />
          </div>
        </div>

        <section className="mt-5 md:mt-8">
          <h2 className="text-[15px] font-bold text-text md:text-base md:font-semibold md:uppercase md:tracking-wide md:text-text-muted">
            Interests
          </h2>
          {interests.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2 md:mt-4 md:gap-3" aria-label="Reading interests">
              {interests.map((topic) => (
                <span
                  key={topic}
                  className="rounded-pill border border-accent/60 bg-accent/10 px-3 py-1.5 text-[12px] font-medium text-accent md:rounded-xl md:border-accent md:bg-accent/20 md:px-4 md:py-2.5 md:text-[15px]"
                >
                  {interestLabel(topic)}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[13px] text-text-muted md:mt-4 md:text-sm">
              {isOwnProfile
                ? "No interests added yet — add some in Settings."
                : "No interests added yet."}
            </p>
          )}
        </section>

        <section className="mt-5 md:mt-8">
          <h2 className="text-[15px] font-bold text-text md:text-base md:font-semibold md:uppercase md:tracking-wide md:text-text-muted">
            Reading Activity
          </h2>

          <div className="md:mt-6 md:flex md:flex-wrap md:gap-x-20 md:gap-y-8">
            <ReadingActivityGroup label="This Month" stats={readingStats.thisMonth} />
            <ReadingActivityGroup label="Lifetime" stats={readingStats.lifetime} />
          </div>

          <span className="mt-6 hidden h-px w-full bg-border md:block" aria-hidden="true" />
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-text-muted md:justify-start md:text-[15px]">
            <OpenBookIcon className="size-3.5 md:size-4" aria-hidden="true" />
            {readingStats.readingDaysThisMonth} reading day
            {readingStats.readingDaysThisMonth === 1 ? "" : "s"} this month
          </p>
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

      <MobileBottomNav profileHref={`/id/${code}`} />
      <Toast message={toast} />
    </div>
  );
}

// The same two numbers at two scales: a compact card on a phone, the
// desktop frame's large figures from md up.
function ReadingActivityGroup({
  label,
  stats,
}: {
  label: string;
  stats: { articlesRead: number; avgMinutes: number };
}) {
  return (
    <div className="mt-3 md:mt-0 md:flex md:flex-col md:gap-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted md:text-base md:normal-case md:tracking-normal md:text-accent">
        {label}
      </p>
      <div className="mt-2 flex h-[62px] items-center gap-3 rounded-card border border-border/60 bg-surface px-4 md:mt-0 md:h-auto md:items-baseline md:gap-8 md:rounded-none md:border-0 md:bg-transparent md:px-0">
        <ActivityStat
          icon={<OpenBookIcon className="size-5 shrink-0 text-accent md:size-9" aria-hidden="true" />}
          value={String(stats.articlesRead)}
          label="articles read"
        />
        <span className="h-8 w-px shrink-0 bg-border md:h-[52px]" aria-hidden="true" />
        <ActivityStat
          icon={<ClockIcon className="size-5 shrink-0 text-accent md:size-9" aria-hidden="true" />}
          value={stats.avgMinutes > 0 ? `${stats.avgMinutes.toFixed(1)} min` : "—"}
          label="avg reading time"
        />
      </div>
    </div>
  );
}

function ActivityStat({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-none">
      {icon}
      <div className="min-w-0 md:flex md:flex-col md:gap-1">
        <p className="truncate text-[15px] font-bold text-text md:text-[52px] md:leading-none">
          {value}
        </p>
        <p className="truncate text-[11px] text-text-muted md:text-[15px]">{label}</p>
      </div>
    </div>
  );
}
