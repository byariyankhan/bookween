"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FeedGrid } from "@/components/feed/feed-grid";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { Navbar } from "@/components/navigation/navbar";
import { MembershipSettingsSheet } from "@/components/profile/membership-settings-sheet";
import { ProfileFieldSheet, type ProfileEditField } from "@/components/profile/profile-field-sheet";
import { WriterSeriesTab } from "@/components/profile/writer-series-tab";
import { WriterServicesTab } from "@/components/profile/writer-services-tab";
import { FollowButton } from "@/components/relationships/follow-button";
import { MessageButton } from "@/components/relationships/message-button";
import { ArrowLeftIcon, CrownIcon, MapPinIcon, ShareNodesIcon } from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { CategoryBadge } from "@/components/verification/category-badge";
import { formatUsdCents } from "@/lib/currency";
import type { PostPreview } from "@/lib/types";
import type { WriterServiceItem } from "@/lib/writer-services";
import type { SeriesSummary } from "@/server/series";

// The profile of an account approved in a verification category.
//
// ONE component for both breakpoints, replacing `mobile-writer-profile.tsx`
// and `desktop-writer-profile.tsx` — 741 lines showing the identical
// things, both rendered into the HTML with one hidden by CSS.
//
// Two rules this layout carries, both the founder's:
// - Actions are **Follow + Message**, never Add Friend. A writer cannot
//   receive friend requests; the reader profile is where that button lives.
// - The stats are **Articles and Followers only**. How many people a writer
//   follows is nobody's business.
const tabs = ["Articles", "Series", "Services", "About"] as const;
type WriterProfileTab = (typeof tabs)[number];

function formatCompactCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(count);
}

export function WriterProfile({
  userId,
  name,
  image,
  code,
  bio,
  about,
  location,
  countryCode,
  regionCode,
  activityText,
  isOnline,
  isOwnProfile,
  isFollowing,
  followerCount,
  membershipPriceUsdCents,
  badge,
  posts,
  services,
  servicesLabel,
  seriesList,
}: {
  userId: string;
  name: string;
  image: string | null;
  code: string;
  bio: string | null;
  about: string | null;
  location: string | null;
  countryCode: string | null;
  regionCode: string | null;
  activityText: string;
  isOnline: boolean;
  isOwnProfile: boolean;
  isFollowing: boolean;
  followerCount: number;
  // The writer's own price. null = membership off.
  membershipPriceUsdCents: number | null;
  // The category-specific badge: the icon SHAPE says why this person is
  // verified, rather than one generic check for everyone.
  badge: { slug: string; label: string; meaning: string };
  posts: PostPreview[];
  services: WriterServiceItem[];
  // Resolved Services-tab label (auto mapping, or the admin's override).
  servicesLabel: string;
  seriesList: SeriesSummary[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<WriterProfileTab>("Articles");
  const [editingField, setEditingField] = useState<ProfileEditField | null>(null);
  const [showMembershipSettings, setShowMembershipSettings] = useState(false);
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
    // Branched on what the browser can do, not on how wide it is.
    if (navigator.share) {
      await navigator.share({ title: name, text: `${name} on Bookween`, url });
      return;
    }
    await navigator.clipboard?.writeText(url);
    showToast("Profile link copied");
  }

  // A reader only sees this card when the writer has membership on. The
  // owner always sees it — it is the way into their own settings.
  const showMembershipCard = isOwnProfile || membershipPriceUsdCents !== null;

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-24 text-text md:pb-0">
      <header className="flex h-14 items-center border-b border-border bg-chrome px-5 md:hidden">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className="-ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-6" aria-hidden="true" />
        </button>
        <p className="ml-3 min-w-0 flex-1 truncate text-base font-bold text-text">{name}</p>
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

      <main className="px-5 pt-6 md:mx-auto md:w-full md:max-w-[900px] md:px-6 md:pb-20 md:pt-4">
        <div className="mb-3 hidden items-center justify-between md:flex">
          <button
            type="button"
            aria-label="Go back"
            onClick={goBack}
            className="flex size-9 items-center justify-center rounded-[18px] border border-border bg-surface text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeftIcon className="size-[18px]" aria-hidden="true" />
          </button>
          <p className="min-w-0 truncate px-4 text-lg font-bold">{name}</p>
          <button
            type="button"
            aria-label="Share profile"
            onClick={() => void shareProfile()}
            className="flex size-9 items-center justify-center rounded-[18px] border border-border bg-surface text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ShareNodesIcon className="size-[18px]" aria-hidden="true" />
          </button>
        </div>

        {/* The Figma mobile frame's header block is a 16px-gapped column;
            desktop puts the avatar, stats and actions on one row. */}
        <div className="flex flex-col gap-4 md:gap-3">
          <div className="flex items-center gap-4 md:gap-6">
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
                  className="size-20 text-[28px] md:size-[120px] md:border-4 md:border-surface md:text-[40px]"
                />
              </button>
            ) : (
              <UserAvatar
                name={name}
                image={image}
                isOnline={isOnline}
                indicatorSize="profile"
                className="size-20 shrink-0 text-[28px] md:size-[120px] md:border-4 md:border-surface md:text-[40px]"
              />
            )}

            <dl className="flex min-w-0 flex-1 items-center gap-3 md:items-baseline md:gap-6">
              <div className="flex min-w-0 flex-1 flex-col items-center gap-1 md:flex-none md:items-start">
                <dd className="text-lg font-bold leading-none text-text md:text-base">
                  {formatCompactCount(posts.length)}
                </dd>
                <dt className="text-xs text-text-muted md:text-sm">Articles</dt>
              </div>
              <span className="h-6 w-px shrink-0 bg-border md:hidden" aria-hidden="true" />
              <div className="flex min-w-0 flex-1 flex-col items-center gap-1 md:flex-none md:items-start">
                <dd className="text-lg font-bold leading-none text-text md:text-base">
                  {formatCompactCount(followerCount)}
                </dd>
                <dt className="text-xs text-text-muted md:text-sm">Followers</dt>
              </div>
            </dl>

            {/* Desktop puts the actions on the header row; on a phone they
                get their own full-width pair below the bio. */}
            <div className="hidden shrink-0 items-center gap-3 md:flex">
              <FollowButton
                userId={userId}
                initiallyFollowing={isFollowing}
                className="!h-9 !w-auto rounded-pill px-6 text-sm"
              />
              <MessageButton
                userId={userId}
                name={name}
                image={image}
                profileHref={`/id/${code}`}
                className="!h-9 !w-auto px-6 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 md:gap-2">
            <h1 className="min-w-0 truncate text-[22px] font-bold leading-7 text-text md:text-[28px] md:leading-tight">
              {name}
            </h1>
            <CategoryBadge slug={badge.slug} label={badge.label} meaning={badge.meaning} />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-text-muted">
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
              className={`inline-flex items-center gap-[5px] font-medium md:gap-1.5 md:rounded-pill md:px-2.5 md:py-1 md:text-xs md:font-semibold ${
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
              className="block w-full text-left text-sm leading-[1.5] text-body focus-visible:ring-2 focus-visible:ring-accent md:max-w-[640px] md:leading-relaxed"
            >
              {bio || <span className="italic text-text-muted">Add a bio</span>}
            </button>
          ) : (
            <p className="text-sm leading-[1.5] text-body md:max-w-[640px] md:leading-relaxed">
              {bio || "No bio yet."}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 md:hidden">
            {/* !w-full: FollowButton's default is a fixed w-[110px]; the
                important modifier widens it to the grid cell without
                touching its other call sites. */}
            <FollowButton userId={userId} initiallyFollowing={isFollowing} className="!w-full" />
            <MessageButton
              userId={userId}
              name={name}
              image={image}
              profileHref={`/id/${code}`}
              className="h-10 w-full text-sm"
            />
          </div>

          {showMembershipCard && (
            <div className="flex items-center justify-between gap-3 rounded-[12px] border border-border bg-surface px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <CrownIcon className="size-[18px] shrink-0 text-accent" aria-hidden="true" />
                  <p className="truncate text-sm font-bold text-text">
                    {isOwnProfile
                      ? membershipPriceUsdCents !== null
                        ? "Membership Active"
                        : "Membership Off"
                      : "Become a Member"}
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-4 text-text-muted">
                  {isOwnProfile
                    ? membershipPriceUsdCents !== null
                      ? "Tap to change your price or turn membership off"
                      : "Tap to set a monthly price for your readers"
                    : "Unlock exclusive articles by this writer"}
                </p>
              </div>
              {isOwnProfile ? (
                <button
                  type="button"
                  aria-label="Membership settings"
                  onClick={() => setShowMembershipSettings(true)}
                  className="shrink-0 rounded-pill bg-accent px-3 py-1.5 text-xs font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {membershipPriceUsdCents !== null
                    ? `${formatUsdCents(membershipPriceUsdCents)}/mo`
                    : "Set up"}
                </button>
              ) : (
                // Payment does not exist yet, so Join says so rather than
                // opening something apologetic.
                <button
                  type="button"
                  onClick={() => window.alert("Memberships aren't available yet.")}
                  title="Memberships aren't available yet"
                  className="shrink-0 rounded-pill bg-accent px-3 py-1.5 text-xs font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Join {formatUsdCents(membershipPriceUsdCents ?? 0)}/mo
                </button>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 flex md:gap-4" role="tablist" aria-label="Profile sections">
          {tabs.map((tab) => {
            const isActive = tab === activeTab;
            return (
              <button
                key={tab === "Services" ? servicesLabel : tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab)}
                className="flex flex-1 flex-col items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-accent md:flex-none md:items-start md:gap-2"
              >
                <span
                  className={`text-sm ${isActive ? "font-bold text-accent md:text-text" : "font-semibold text-text-muted"}`}
                >
                  {tab === "Services" ? servicesLabel : tab}
                </span>
                <span
                  className={`h-0.5 w-6 rounded-full md:w-10 ${isActive ? "bg-accent" : "bg-transparent"}`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          {activeTab === "Articles" &&
            (posts.length > 0 ? (
              // FeedGrid is one column below sm, which is the mobile design,
              // and up to three at desktop. It also carries the owner's
              // manage menu — which the mobile tree never passed, so an
              // owner on a phone had no way to edit or delete their own
              // article from their own profile.
              <FeedGrid
                posts={posts}
                showAuthor={false}
                maxColumns={3}
                showManageActions={isOwnProfile}
              />
            ) : (
              <p className="py-10 text-center text-sm text-text-muted md:py-12">
                No articles published yet.
              </p>
            ))}

          {activeTab === "Series" && (
            <WriterSeriesTab series={seriesList} isOwnProfile={isOwnProfile} />
          )}

          {activeTab === "Services" && (
            <WriterServicesTab items={services} isOwnProfile={isOwnProfile} tabLabel={servicesLabel} />
          )}

          {activeTab === "About" && (
            <div className="flex flex-col gap-4 text-sm leading-[21px] md:max-w-[640px] md:leading-relaxed">
              <div>
                <h2 className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">
                  About
                </h2>
                {/* whitespace-pre-line keeps the writer's own paragraph
                    breaks — `about` is long-form (up to 3000 characters,
                    written in Settings), unlike the one-line header bio. */}
                {about ? (
                  <p className="mt-1 whitespace-pre-line text-body">{about}</p>
                ) : (
                  <p className="mt-1 text-text-muted">
                    {bio || "This writer hasn't written an about yet."}
                  </p>
                )}
              </div>
              <div>
                <h2 className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">
                  Location
                </h2>
                <p className="mt-1 text-body">{location || "No location set."}</p>
              </div>
            </div>
          )}
        </div>
      </main>

      {showMembershipSettings && (
        <MembershipSettingsSheet
          initialPriceUsdCents={membershipPriceUsdCents}
          onClose={() => setShowMembershipSettings(false)}
        />
      )}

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
