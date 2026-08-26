"use client";

import Link from "next/link";
import { articleCoverAlt } from "@/lib/media-keys";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MembersOnlyBadge } from "@/components/article/members-only-badge";
import { CategoryBadge } from "@/components/verification/category-badge";
import { MembershipBlockedSheet } from "@/components/profile/membership-blocked-sheet";
import { MembershipSettingsSheet } from "@/components/profile/membership-settings-sheet";
import { ProfileFieldSheet, type ProfileEditField } from "@/components/profile/profile-field-sheet";
import { FollowButton } from "@/components/profile/follow-button";
import { MessageButton } from "@/components/profile/message-button";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import {
  ArrowLeftIcon,
  CrownIcon,
  MapPinIcon,
  OpenBookIcon,
  ShareNodesIcon,
} from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WriterSeriesTab } from "@/components/profile/writer-series-tab";
import { WriterServicesTab } from "@/components/profile/writer-services-tab";
import type { WriterServiceItem } from "@/lib/writer-services";
import type { SeriesSummary } from "@/server/series";
import { formatUsdCents } from "@/lib/currency";
import type { PostPreview } from "@/lib/types";

// The Writer/Author mobile profile — rendered by /id/[code] only when the
// profile's `verifiedCategory` is set (a real staff-approved verification;
// see the decide endpoint), the Reader profile otherwise. This is the
// Reader→Writer branching the role rule describes: every account starts as
// a Reader, and approval is what switches their public profile to this
// layout. Built to match the "writer profile mobile" Figma frame (368:121)
// exactly, per the user's explicit request.
//
// Per the confirmed interaction matrix, a Writer profile's actions are
// Follow + Message (a Reader's are Add Friend + Message) — the matrix only
// depends on the target's role.
//
// Honest-data notes (kept truthful without deviating from the frame):
// - The Membership CTA card renders per the design, but no
//   membership/payment backend exists — tapping Join says so honestly
//   (same pattern as every other backend-less action in this app) instead
//   of pretending a payment flow exists.
// - Series/Services tab *content*: no series or services concept exists
//   anywhere in the schema; the tabs render with an honest empty state.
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
  about,
  location,
  activityText,
  isOnline,
  isOwnProfile,
  isFollowing,
  followerCount,
  membershipPriceUsdCents,
  isMonetized,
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
  // Long-form About-tab text (profile.about) — distinct from the short
  // header `bio`.
  about: string | null;
  location: string | null;
  activityText: string;
  isOnline: boolean;
  isOwnProfile: boolean;
  isFollowing: boolean;
  followerCount: number;
  // The writer's own membership price (null = membership off).
  membershipPriceUsdCents: number | null;
  // Whether staff approved this writer's monetization application
  // (profile.monetizedAt) — the owner's membership tap opens the real
  // settings sheet only when true; otherwise the membership-blocked
  // popup explains what's missing.
  isMonetized: boolean;
  // The writer's category-specific verification badge — slug keys the
  // icon (verification-badges.tsx); label/meaning come from the
  // DB-managed category row.
  badge: { slug: string; label: string; meaning: string };
  posts: PostPreview[];
  services: WriterServiceItem[];
  // Resolved Services-tab label (auto mapping or admin override).
  servicesLabel: string;
  seriesList: SeriesSummary[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<WriterProfileTab>("Articles");
  // Tap-to-edit: which owner field is being edited (photo/bio/location).
  const [editingField, setEditingField] = useState<ProfileEditField | null>(null);
  const [showMembershipSettings, setShowMembershipSettings] = useState(false);
  const [showMembershipBlocked, setShowMembershipBlocked] = useState(false);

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

      {/* The frame's Profile Header block is a 16px-gapped column; major
          sections (header block / tabs / content grid) sit 24px apart. */}
      <main className="px-5 pt-6">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            {/* Owner tap-to-edit: tapping your own photo opens the
                Update/Remove Photo sheet; visitors get the plain avatar. */}
            {isOwnProfile ? (
              <button
                type="button"
                aria-label="Update or remove profile photo"
                onClick={() => setEditingField("photo")}
                className="shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-accent"
              >
                <UserAvatar name={name} image={image} isOnline={isOnline} indicatorSize="profile" className="size-20 text-[28px]" />
              </button>
            ) : (
              <UserAvatar
                name={name}
                image={image}
                isOnline={isOnline}
                indicatorSize="profile"
                className="size-20 shrink-0 text-[28px]"
              />
            )}
            {/* The frame's visible stats are Articles and Followers only —
                its layer data does carry a third "Following" item, but that
                node overflows the 375px frame and is clipped out of the
                visible design, so it doesn't render here either. */}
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
            </dl>
          </div>

          <div className="flex items-center gap-1.5">
            <h1 className="min-w-0 truncate text-[22px] font-bold leading-7 text-text">{name}</h1>
            {/* The category-specific badge (founder's model: the icon
                SHAPE says why this person is verified — no generic
                check). Real — this layout only renders at all because
                verifiedCategory is set; tap explains the meaning. */}
            <CategoryBadge slug={badge.slug} label={badge.label} meaning={badge.meaning} />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-text-muted">
            {isOwnProfile ? (
              <button
                type="button"
                aria-label="Edit or remove location"
                onClick={() => setEditingField("location")}
                className="inline-flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-accent"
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
            {(location || isOwnProfile) && <span className="h-3 w-px bg-border" aria-hidden="true" />}
            <span className={`inline-flex items-center gap-[5px] font-medium ${isOnline ? "text-online" : "text-text-muted"}`}>
              <span className={`size-1.5 rounded-full ${isOnline ? "bg-online" : "bg-text-muted"}`} />
              {activityText}
            </span>
          </div>

          {isOwnProfile ? (
            <button
              type="button"
              aria-label="Edit or remove bio"
              onClick={() => setEditingField("bio")}
              className="block w-full text-left text-sm leading-[1.5] text-body focus-visible:ring-2 focus-visible:ring-accent"
            >
              {bio || <span className="italic text-text-muted">Add a bio</span>}
            </button>
          ) : (
            <p className="text-sm leading-[1.5] text-body">{bio || "No bio yet."}</p>
          )}

          <div className="grid grid-cols-2 gap-3">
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

          {/* Membership card, driven by the writer's own real setting
              (profile.membershipPriceUsdCents, edited via the
              membership-settings-popup frame's sheet below). Readers only
              see it when the writer has membership on — "No Membership"
              hides it entirely. The owner always sees it as the tap target
              for their settings. Payment itself still doesn't exist, so a
              reader's Join stays an honest "not available yet". */}
          {isOwnProfile ? (
            <button
              type="button"
              aria-label="Membership settings"
              onClick={() =>
                isMonetized ? setShowMembershipSettings(true) : setShowMembershipBlocked(true)
              }
              className="flex items-center justify-between gap-3 rounded-[12px] border border-border bg-[#161B22] px-4 py-3.5 text-left transition-colors hover:border-text-muted/40 focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <CrownIcon className="size-[18px] shrink-0 text-accent" aria-hidden="true" />
                  <p className="truncate text-sm font-bold text-white">
                    {membershipPriceUsdCents !== null ? "Membership Active" : "Membership Off"}
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-4 text-text-muted">
                  {membershipPriceUsdCents !== null
                    ? "Tap to change your price or turn membership off"
                    : isMonetized
                      ? "Tap to set a monthly price for your readers"
                      : "Unlocks once you're an approved monetized publisher"}
                </p>
              </div>
              <span className="shrink-0 rounded-pill bg-accent px-3 py-1.5 text-xs font-semibold text-white">
                {membershipPriceUsdCents !== null
                  ? `${formatUsdCents(membershipPriceUsdCents)}/mo`
                  : "Set up"}
              </span>
            </button>
          ) : (
            membershipPriceUsdCents !== null && (
              <div className="flex items-center justify-between gap-3 rounded-[12px] border border-border bg-[#161B22] px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <CrownIcon className="size-[18px] shrink-0 text-accent" aria-hidden="true" />
                    <p className="truncate text-sm font-bold text-white">Become a Member</p>
                  </div>
                  <p className="mt-1.5 text-xs leading-4 text-text-muted">
                    Unlock exclusive articles by this writer
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.alert("Memberships aren't available yet.")}
                  title="Memberships aren't available yet"
                  className="shrink-0 rounded-pill bg-accent px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Join {formatUsdCents(membershipPriceUsdCents)}/mo
                </button>
              </div>
            )
          )}
        </div>

        <div className="mt-6 flex" role="tablist" aria-label="Profile sections">
          {tabs.map((tab) => {
            const isActive = tab === activeTab;
            return (
              <button
                key={tab === "Services" ? servicesLabel : tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab)}
                className="flex flex-1 flex-col items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className={`text-sm ${isActive ? "font-bold text-accent" : "font-semibold text-text-muted"}`}>
                  {tab === "Services" ? servicesLabel : tab}
                </span>
                <span
                  className={`h-0.5 w-6 rounded-full ${isActive ? "bg-accent" : "bg-transparent"}`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          {activeTab === "Articles" &&
            (posts.length > 0 ? (
              <div className="flex flex-col gap-4">
                {posts.map((post) => (
                  <Link
                    key={post.id}
                    href={`/p/${post.id}${post.visibility === "members" ? "?src=profile" : ""}`}
                    className="flex flex-col gap-3 overflow-hidden rounded-card border border-border bg-chrome p-4 focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <div className="relative">
                      {post.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
                        <img
                          src={post.thumbnailUrl}
                          alt={articleCoverAlt(post.title)}
                          className="h-[180px] w-full rounded-[12px] object-cover"
                        />
                      ) : (
                        <div className="flex h-[180px] w-full items-center justify-center rounded-[12px] bg-surface">
                          <OpenBookIcon className="size-10 text-text-muted/40" aria-hidden="true" />
                        </div>
                      )}
                      {post.visibility === "members" && (
                        <span className="absolute bottom-2 right-2">
                          <MembersOnlyBadge />
                        </span>
                      )}
                    </div>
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
            <WriterSeriesTab series={seriesList} isOwnProfile={isOwnProfile} />
          )}

          {activeTab === "Services" && (
            <WriterServicesTab items={services} isOwnProfile={isOwnProfile} tabLabel={servicesLabel} />
          )}

          {activeTab === "About" && (
            <div className="flex flex-col gap-4 text-sm leading-[21px]">
              <div>
                <h2 className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">About</h2>
                {/* whitespace-pre-line keeps the writer's own paragraph
                    breaks — `about` is long-form text (up to 3000 chars,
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
                <h2 className="text-[13px] font-semibold uppercase tracking-wide text-text-muted">Location</h2>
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

      {showMembershipBlocked && (
        <MembershipBlockedSheet onClose={() => setShowMembershipBlocked(false)} />
      )}

      {editingField && (
        <ProfileFieldSheet
          field={editingField}
          name={name}
          image={image}
          initialBio={bio}
          initialLocation={location}
          onClose={() => setEditingField(null)}
        />
      )}

      <MobileBottomNav profileHref={`/id/${code}`} />
    </div>
  );
}
