"use client";
import Link from "next/link";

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
// Figma 04.02 (My Profile — Writer, 363:4) and 04.04 (Writer Profile —
// Visitor View, 368:121) in one component, because they are one screen
// asked two questions. What genuinely differs, and does so in both frames:
//
// - The owner's header reads "My Profile"; a visitor's reads the name.
// - The owner's stats sit in a full-width card UNDER the bio; a visitor's
//   sit beside the avatar. Both are Articles and Followers. 04.02 draws a
//   Following count and it is deliberately NOT built: the founder has now
//   removed that number three times, most recently from his own profile.
// - A visitor gets Follow + Message and the Become a Member card; the owner
//   gets the membership card as the way into their own price settings.
//
// ONE component for both breakpoints too (docs/design/RESPONSIVE_RULES.md).
// A writer cannot receive friend requests, so Add Friend never appears here.
const tabs = ["Articles", "Member-only", "Series", "Services", "About"] as const;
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
  viewerMembership = "none",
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
  // Whether the VIEWER already holds a membership with this writer. A
  // member seeing "Become a Member" would be told to buy what they already
  // have, and would have no way from here into 08.05 to manage it.
  viewerMembership?: "none" | "active" | "canceled";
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

  // The two tabs the frames split: Articles is what anyone can open,
  // Member-only is the writer's paid shelf. A locked reader still sees the
  // cards — the lock is enforced when the article itself is opened.
  const publicPosts = posts.filter((post) => post.visibility !== "members");
  const memberPosts = posts.filter((post) => post.visibility === "members");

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
    showToast("Profile link copied");
  }

  // A reader only sees this card when the writer has membership on. The
  // owner always sees it — it is the way into their own settings.
  const showMembershipCard =
    isOwnProfile || membershipPriceUsdCents !== null || viewerMembership !== "none";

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

      <main className="px-5 pt-6 md:mx-auto md:w-full md:max-w-[900px] md:px-6 md:pb-20 md:pt-8">
        <div className="flex flex-col gap-4">
          {/* The owner's avatar stands alone (04.02); a visitor's shares its
              row with the stats (04.04). */}
          <div className={isOwnProfile ? "" : "flex items-center gap-4"}>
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
              <>
                <UserAvatar
                  name={name}
                  image={image}
                  isOnline={isOnline}
                  indicatorSize="profile"
                  className="size-20 shrink-0 border-2 border-border text-[28px] md:size-[104px] md:text-4xl"
                />
                <dl className="flex min-w-0 flex-1 items-center gap-3">
                  <Stat value={formatCompactCount(posts.length)} label="Articles" />
                  <span className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />
                  <Stat value={formatCompactCount(followerCount)} label="Followers" />
                </dl>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <h1 className="min-w-0 truncate text-[22px] font-bold leading-tight text-text md:text-[28px]">
              {name}
            </h1>
            <CategoryBadge slug={badge.slug} label={badge.label} meaning={badge.meaning} />
          </div>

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
            <p className="text-sm leading-[1.5] text-body md:max-w-[640px]">
              {bio || "No bio yet."}
            </p>
          )}

          {/* Own profile: the three-stat card under the bio (04.02). */}
          {isOwnProfile && (
            <dl className="flex items-center justify-between rounded-[12px] bg-card py-3 md:max-w-[520px]">
              <Stat value={formatCompactCount(posts.length)} label="Articles" />
              <span className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />
              <Stat value={formatCompactCount(followerCount)} label="Followers" />
            </dl>
          )}

          {!isOwnProfile && (
            <div className="grid grid-cols-2 gap-3 md:max-w-[420px]">
              <FollowButton
                userId={userId}
                initiallyFollowing={isFollowing}
                variant="profile"
              />
              <MessageButton
                userId={userId}
                name={name}
                image={image}
                profileHref={`/id/${code}`}
                className="h-10 w-full text-sm"
              />
            </div>
          )}

          {showMembershipCard && (
            <div className="flex items-center justify-between gap-3 rounded-[12px] border border-border bg-card px-4 py-3.5 md:max-w-[560px]">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <CrownIcon className="size-[18px] shrink-0 text-accent" aria-hidden="true" />
                  <p className="truncate text-sm font-bold text-text">
                    {isOwnProfile
                      ? membershipPriceUsdCents !== null
                        ? "Membership Active"
                        : "Membership Off"
                      : viewerMembership === "active"
                        ? "Membership Active"
                        : viewerMembership === "canceled"
                          ? "Membership Canceled"
                          : "Become a Member"}
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-4 text-text-muted">
                  {isOwnProfile
                    ? membershipPriceUsdCents !== null
                      ? "Tap to change your price or turn membership off"
                      : "Tap to set a monthly price for your readers"
                    : viewerMembership === "active"
                      ? "You support this writer — tap Manage to see or cancel it"
                      : viewerMembership === "canceled"
                        ? "Canceled — you keep access until the paid period ends"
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
              ) : viewerMembership !== "none" ? (
                <Link
                  href={`/memberships/${code}`}
                  className="shrink-0 rounded-pill border border-border px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Manage
                </Link>
              ) : (
                // Payment does not exist yet. A disabled button with the
                // reason under it says so where the reader already is —
                // the same treatment the article paywall uses, rather than
                // an alert box that has to be dismissed to learn nothing.
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <button
                    type="button"
                    disabled
                    className="rounded-pill bg-accent px-3 py-1.5 text-xs font-semibold text-accent-contrast opacity-60"
                  >
                    Join {formatUsdCents(membershipPriceUsdCents ?? 0)}/mo
                  </button>
                  <span className="text-[10px] text-text-muted">Memberships open soon</span>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center" role="tablist" aria-label="Profile sections">
          {tabs.map((tab) => {
            const isActive = tab === activeTab;
            const label = tab === "Services" ? servicesLabel : tab;
            return (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab)}
                className="flex flex-1 flex-col items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span
                  className={`truncate text-[11px] md:text-sm ${
                    isActive ? "font-bold text-accent" : "font-semibold text-text-muted"
                  }`}
                >
                  {label}
                </span>
                <span
                  className={`h-0.5 w-6 rounded-full ${isActive ? "bg-accent" : "bg-transparent"}`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
        <span className="block h-px w-full bg-border" aria-hidden="true" />

        <div className="mt-6">
          {activeTab === "Articles" &&
            (publicPosts.length > 0 ? (
              // FeedGrid is one column below sm, which is the mobile design,
              // and up to three at desktop. It also carries the owner's
              // manage menu, so an owner can edit or delete their own
              // article from their own profile at any width.
              <FeedGrid
                posts={publicPosts}
                showAuthor={false}
                maxColumns={3}
                showManageActions={isOwnProfile}
              />
            ) : (
              <EmptyTab>No articles published yet.</EmptyTab>
            ))}

          {activeTab === "Member-only" &&
            (memberPosts.length > 0 ? (
              <FeedGrid
                posts={memberPosts}
                showAuthor={false}
                maxColumns={3}
                showManageActions={isOwnProfile}
              />
            ) : (
              <EmptyTab>
                {isOwnProfile
                  ? "You haven't published anything member-only yet."
                  : "No member-only articles yet."}
              </EmptyTab>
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

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
      <dd className="text-lg font-bold leading-none text-text">{value}</dd>
      <dt className="text-xs text-text-muted">{label}</dt>
    </div>
  );
}

function EmptyTab({ children }: { children: React.ReactNode }) {
  return <p className="py-10 text-center text-sm text-text-muted md:py-12">{children}</p>;
}
