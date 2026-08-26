"use client";

import Link from "next/link";
import { useState } from "react";
import { CategoryBadge } from "@/components/verification/category-badge";
import { MembershipBlockedSheet } from "@/components/profile/membership-blocked-sheet";
import { MembershipSettingsSheet } from "@/components/profile/membership-settings-sheet";
import { FollowButton } from "@/components/profile/follow-button";
import { MessageButton } from "@/components/profile/message-button";
import { ProfileFieldSheet, type ProfileEditField } from "@/components/profile/profile-field-sheet";
import { FeedGrid } from "@/components/feed/feed-grid";
import { Navbar } from "@/components/navigation/navbar";
import { ArrowLeftIcon, CrownIcon, MapPinIcon, ShareNodesIcon } from "@/components/ui/icons";
import { Toast, useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WriterSeriesTab } from "@/components/profile/writer-series-tab";
import { WriterServicesTab } from "@/components/profile/writer-services-tab";
import type { WriterServiceItem } from "@/lib/writer-services";
import type { SeriesSummary } from "@/server/series";
import { formatUsdCents } from "@/lib/currency";
import type { PostPreview } from "@/lib/types";

function formatCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/.0$/, "")}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/.0$/, "")}K`;
  return String(value);
}

const tabs = ["Articles", "Series", "Services", "About"] as const;
type Tab = (typeof tabs)[number];

// The desktop Writer profile, from the Figma desktop-writer-profile frame
// (269:1254): standard navbar, a 900px column — back/name/share row, 120px
// avatar beside the stats row and Follow/Message, 28px name + category
// badge, location + live activity pill, bio, the membership card, then
// Articles/Series/Services/About tabs. Same real data and rules as the
// mobile writer profile; Series/Services stay honest empty states (no such
// features exist yet).
export function DesktopWriterProfile({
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
  about: string | null;
  location: string | null;
  activityText: string;
  isOnline: boolean;
  isOwnProfile: boolean;
  isFollowing: boolean;
  followerCount: number;
  membershipPriceUsdCents: number | null;
  isMonetized: boolean;
  badge: { slug: string; label: string; meaning: string };
  posts: PostPreview[];
  services: WriterServiceItem[];
  // Resolved Services-tab label (auto mapping or admin override).
  servicesLabel: string;
  seriesList: SeriesSummary[];
}) {
  const [activeTab, setActiveTab] = useState<Tab>("Articles");
  const [showMembershipSettings, setShowMembershipSettings] = useState(false);
  const [showMembershipBlocked, setShowMembershipBlocked] = useState(false);
  const [editingField, setEditingField] = useState<ProfileEditField | null>(null);
  const { toast, showToast } = useToast();

  // Desktop share is copy-the-link with visible feedback — the OS share
  // sheet is a mobile pattern, and the old silent clipboard fallback gave
  // no sign anything happened (founder report).
  async function shareProfile() {
    await navigator.clipboard?.writeText(window.location.href);
    showToast("Profile link copied");
  }

  const showMembershipCard = isOwnProfile || membershipPriceUsdCents != null;

  return (
    <div className="hidden min-h-screen bg-canvas text-text md:block">
      <Navbar />
      <main className="mx-auto flex w-full max-w-[900px] flex-col gap-3 px-6 pb-20 pt-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Go back"
            className="flex size-9 items-center justify-center rounded-[18px] border border-border bg-surface text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeftIcon className="size-[18px]" aria-hidden="true" />
          </Link>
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

        <div className="flex items-center gap-6">
          {/* Owner tap-to-edit, same convention as the mobile profile (no
              separate Edit Profile button — founder's rule): photo, bio,
              and location each open the shared field sheet, which centers
              as a modal at this breakpoint. */}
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
                className="size-[120px] border-4 border-surface text-[40px]"
                isOnline={isOnline}
                indicatorSize="profile"
              />
            </button>
          ) : (
            <UserAvatar
              name={name}
              image={image}
              className="size-[120px] shrink-0 border-4 border-surface text-[40px]"
              isOnline={isOnline}
              indicatorSize="profile"
            />
          )}
          {/* Articles | Followers only — how many people a writer follows
              is private (founder's rule; the mobile writer profile made
              the same cut). */}
          <dl className="flex min-w-0 flex-1 items-baseline gap-6">
            {[
              { value: posts.length, label: "Articles" },
              { value: followerCount, label: "Followers" },
            ].map((stat) => (
              <div key={stat.label} className="flex flex-col gap-1">
                <dt className="sr-only">{stat.label}</dt>
                <dd className="text-base font-bold">{formatCount(stat.value)}</dd>
                <dd className="text-sm text-text/40">{stat.label}</dd>
              </div>
            ))}
          </dl>
          <div className="flex shrink-0 items-center gap-3">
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

        <div className="flex items-center gap-2">
          <h1 className="text-[28px] font-bold leading-tight">{name}</h1>
          <CategoryBadge slug={badge.slug} label={badge.label} meaning={badge.meaning} />
        </div>

        <div className="flex items-center gap-3">
          {isOwnProfile ? (
            <button
              type="button"
              aria-label="Edit or remove location"
              onClick={() => setEditingField("location")}
              className="flex items-center gap-1.5 text-[13px] text-text-muted hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
            >
              <MapPinIcon className="size-4" aria-hidden="true" />
              {location || <span className="italic">Add location</span>}
            </button>
          ) : (
            location && (
              <span className="flex items-center gap-1.5 text-[13px] text-text-muted">
                <MapPinIcon className="size-4" aria-hidden="true" />
                {location}
              </span>
            )
          )}
          <span
            className={`flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-semibold ${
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
            className="block max-w-[640px] text-left text-sm leading-relaxed text-body focus-visible:ring-2 focus-visible:ring-accent"
          >
            {bio || <span className="italic text-text-muted">Add a bio</span>}
          </button>
        ) : (
          bio && <p className="max-w-[640px] text-sm leading-relaxed text-body">{bio}</p>
        )}

        {showMembershipCard && (
          <button
            type="button"
            onClick={() => {
              if (!isOwnProfile) {
                window.alert("Memberships aren't available yet.");
                return;
              }
              if (isMonetized) setShowMembershipSettings(true);
              else setShowMembershipBlocked(true);
            }}
            className="flex w-full items-center justify-between rounded-xl border border-text-muted/15 bg-[#161b22] px-4 py-3.5 text-left transition-colors hover:border-text-muted/30 focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="flex min-w-0 flex-col gap-1.5">
              <span className="flex items-center gap-2">
                <CrownIcon className="size-[18px] text-gold" aria-hidden="true" />
                <span className="text-sm font-bold text-white">
                  {isOwnProfile
                    ? membershipPriceUsdCents != null
                      ? "Membership Active"
                      : "Membership Off"
                    : "Become a Member"}
                </span>
              </span>
              <span className="text-xs text-text-muted">
                {isOwnProfile
                  ? isMonetized
                    ? "Manage your membership price"
                    : "Unlocks once you're an approved monetized publisher"
                  : "Unlock exclusive articles by this writer"}
              </span>
            </span>
            <span className="shrink-0 rounded-pill bg-accent px-3 py-1.5 text-xs font-semibold text-white">
              {isOwnProfile
                ? membershipPriceUsdCents != null
                  ? `${formatUsdCents(membershipPriceUsdCents)}/mo`
                  : "Set up"
                : `Join ${formatUsdCents(membershipPriceUsdCents ?? 0)}/mo`}
            </span>
          </button>
        )}

        <nav className="mt-1 flex items-center gap-4" aria-label="Profile sections">
          {tabs.map((tab) => (
            <button
              key={tab === "Services" ? servicesLabel : tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex flex-col gap-2 text-sm focus-visible:ring-2 focus-visible:ring-accent ${
                activeTab === tab ? "font-bold text-text" : "font-semibold text-text-muted"
              }`}
            >
              {tab === "Services" ? servicesLabel : tab}
              <span
                className={`h-0.5 w-10 rounded ${activeTab === tab ? "bg-accent" : "bg-transparent"}`}
                aria-hidden="true"
              />
            </button>
          ))}
        </nav>

        {activeTab === "Articles" &&
          (posts.length > 0 ? (
            <FeedGrid posts={posts} showAuthor={false} maxColumns={3} fromProfile showManageActions={isOwnProfile} />
          ) : (
            <p className="py-12 text-center text-sm text-text-muted">No articles published yet.</p>
          ))}
        {activeTab === "Series" && (
          <WriterSeriesTab series={seriesList} isOwnProfile={isOwnProfile} />
        )}
        {activeTab === "Services" && (
          <WriterServicesTab items={services} isOwnProfile={isOwnProfile} tabLabel={servicesLabel} />
        )}
        {activeTab === "About" && (
          <div className="max-w-[640px] py-2">
            <p className="whitespace-pre-line text-sm leading-relaxed text-body">
              {about || bio || "This writer hasn't written an about yet."}
            </p>
            {location && (
              <p className="mt-4 flex items-center gap-1.5 text-sm text-text-muted">
                <MapPinIcon className="size-4" aria-hidden="true" />
                {location}
              </p>
            )}
          </div>
        )}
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
      <Toast message={toast} />
    </div>
  );
}
