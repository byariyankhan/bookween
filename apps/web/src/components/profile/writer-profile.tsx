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
import {
  WRITER_PROFILE_TABS,
  type WriterProfileTab,
} from "@/lib/writer-profile-tabs";
import type { SeriesSummary } from "@/server/series";

// The profile of an account approved in a verification category.
//
// Figma 04.02 (My Profile — Writer) and 04.04 (Writer Profile — Visitor
// View): mobile 363:4 / 368:121, desktop 909:123 / 269:1254. Four frames,
// one screen asked two questions — and the desktop pair says so outright,
// because they share the same 900px column at x=510 and the owner frame
// marks `actions`, `membership-cta-card` and the THIRD `stat-item`
// (Following) hidden rather than redrawing the screen without them.
//
// What genuinely differs, in all four:
//
// - The owner's header reads "My Profile"; a visitor's reads the name.
// - A visitor gets Follow + Message and the Become a Member card; the owner
//   gets the membership card as the way into their own price settings.
// - Where the stats sit. On a phone the owner's are a card under the bio
//   and a visitor's sit beside the avatar; at desktop BOTH frames put them
//   beside the avatar. That is a position change, not a second copy of the
//   numbers, so the header is one grid and the stats are one <dl> that
//   `order-last` pushes below the bio on an owner's phone and `md:order-none`
//   returns to the avatar's row. Rendering the same two numbers twice in
//   one document is the split-tree pattern this project spent a pass
//   deleting; a grid can move a node, a breakpoint fork can only copy it.
//
// 909:123 draws a Following count and it is deliberately NOT built: the
// founder has removed that number three times — and the frame's own layer
// is hidden, so the frame agrees.
//
// ONE component for both breakpoints too (docs/design/RESPONSIVE_RULES.md).
// A writer cannot receive friend requests, so Add Friend never appears here.
const tabs = WRITER_PROFILE_TABS;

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
  checkoutAvailable = false,
  badge,
  posts,
  services,
  servicesLabel,
  seriesList,
  initialTab = "Articles",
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
  // Whether a payment provider is configured server-side. False keeps the
  // honest disabled Join this card shipped with.
  checkoutAvailable?: boolean;
  // The category-specific badge: the icon SHAPE says why this person is
  // verified, rather than one generic check for everyone.
  badge: { slug: string; label: string; meaning: string };
  posts: PostPreview[];
  services: WriterServiceItem[];
  // Resolved Services-tab label (auto mapping, or the admin's override).
  servicesLabel: string;
  seriesList: SeriesSummary[];
  // Which shelf the caller asked for. Resolved on the server from ?tab=,
  // so it is the FIRST render's value rather than a flash of Articles
  // followed by a swap.
  initialTab?: WriterProfileTab;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<WriterProfileTab>(initialTab);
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
      <div className="hidden md:block">
        <Navbar />
      </div>

      {/* One title row, not two. 909:152 draws the same back / title / share
          row the phone does, only 36px tall inside the 900px column instead
          of a full-width bar — so this is the same element with its chrome
          dropped at md, and the Navbar sits above it so the desktop order
          comes out right. */}
      <header className="flex h-14 items-center border-b border-border bg-canvas px-5 md:mx-auto md:mt-4 md:h-9 md:w-full md:max-w-[948px] md:border-0 md:px-6 md:py-0">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className="tap-target -ml-1 flex size-8 items-center justify-center rounded-full text-text hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent md:ml-0 md:size-9"
        >
          <ArrowLeftIcon className="size-6 md:size-[18px]" aria-hidden="true" />
        </button>
        {/* The frames title this "My Profile" for the owner and the person's
            name for a visitor — the same screen answering "whose is this". */}
        <p className="ml-3 min-w-0 flex-1 truncate text-base font-bold text-text md:ml-0 md:text-center md:text-lg">
          {isOwnProfile ? "My Profile" : name}
        </p>
        <button
          type="button"
          aria-label="Share profile"
          onClick={() => void shareProfile()}
          className="tap-target flex size-8 items-center justify-center rounded-full text-text hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent md:size-9"
        >
          <ShareNodesIcon className="size-[22px] md:size-[18px]" aria-hidden="true" />
        </button>
      </header>

      <main className="px-5 pt-6 md:mx-auto md:w-full md:max-w-[948px] md:px-6 md:pb-20 md:pt-3">
        <div className="flex flex-col gap-4">
          {/* 909:160 / 269:1254: at desktop the photo, the stats and (for a
              visitor) the actions share one row, with name, place and bio on
              full-width rows under it. On a phone the owner's stats drop
              below the bio as a card and a visitor's stay beside the photo —
              which is a placement difference, so this is a grid with one
              stats node moved by `order`, not two stats blocks. */}
          <div
            className={`grid items-center gap-4 md:gap-x-4 md:gap-y-3 ${
              isOwnProfile ? "grid-cols-[auto_1fr]" : "grid-cols-[auto_1fr] md:grid-cols-[auto_1fr_auto]"
            }`}
          >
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
                  className="size-20 border-2 border-border text-[28px] md:size-[120px] md:text-[40px]"
                />
              </button>
            ) : (
              <UserAvatar
                name={name}
                image={image}
                isOnline={isOnline}
                indicatorSize="profile"
                className="size-20 shrink-0 border-2 border-border text-[28px] md:size-[120px] md:text-[40px]"
              />
            )}

            {/* ONE stats block for both states. The owner's phone frame draws
                it as a card under the bio, so `order-last` puts it there;
                every other frame puts it beside the photo. */}
            <dl
              className={`flex items-center md:order-none md:col-start-2 md:row-start-1 md:justify-start md:gap-6 md:rounded-none md:bg-transparent md:p-0 ${
                isOwnProfile
                  ? "order-last col-span-2 justify-between rounded-card bg-card py-3"
                  : "min-w-0 gap-3"
              }`}
            >
              <Stat value={formatCompactCount(posts.length)} label="Articles" />
              <span className="h-6 w-px shrink-0 bg-border md:hidden" aria-hidden="true" />
              <Stat value={formatCompactCount(followerCount)} label="Followers" />
            </dl>

            {!isOwnProfile && (
              // 909:173 closes the row with these at the right edge (92 + 110
              // at x=686); on a phone they are a full-width two-up grid.
              <div className="order-last col-span-2 grid grid-cols-2 gap-3 md:order-none md:col-span-1 md:col-start-3 md:row-start-1 md:flex md:shrink-0">
                <FollowButton
                  userId={userId}
                  initiallyFollowing={isFollowing}
                  variant="profile"
                  className="shrink-0 md:w-[92px]"
                />
                <MessageButton
                  userId={userId}
                  name={name}
                  image={image}
                  profileHref={`/id/${code}`}
                  className="h-10 w-full shrink-0 text-sm md:w-[110px]"
                />
              </div>
            )}

            <div
              className={`col-span-2 flex items-center gap-1.5 md:gap-2 ${
                isOwnProfile ? "md:col-span-2" : "md:col-span-3"
              }`}
            >
              <h1 className="min-w-0 truncate text-[22px] font-bold leading-tight text-text md:text-[28px]">
                {name}
              </h1>
              <CategoryBadge slug={badge.slug} label={badge.label} meaning={badge.meaning} />
            </div>

            <div
              className={`col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-muted ${
                isOwnProfile ? "md:col-span-2" : "md:col-span-3"
              }`}
            >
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
              {/* 909:182 draws no divider at desktop — the presence reading is
                  its own chip there instead. */}
              {(location || isOwnProfile) && (
                <span className="h-3 w-px bg-border md:hidden" aria-hidden="true" />
              )}
              <span
                className={`inline-flex items-center gap-[5px] font-medium md:gap-1.5 md:rounded-pill md:bg-surface md:px-2.5 md:py-1 ${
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
                className="col-span-2 block w-full text-left text-sm leading-[1.5] text-body focus-visible:ring-2 focus-visible:ring-accent md:col-span-2"
              >
                {bio || <span className="italic text-text-muted">Add a bio</span>}
              </button>
            ) : (
              <p className="col-span-2 text-sm leading-[1.5] text-body md:col-span-3">
                {bio || "No bio yet."}
              </p>
            )}
          </div>

          {showMembershipCard && (
            <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-card px-4 py-3.5">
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
              ) : checkoutAvailable ? (
                // 08.02 Membership Checkout, not a payment overlay in
                // place: the offer — price, what it buys, cancel terms —
                // is Bookween's to state before any card field appears.
                <Link
                  href={`/memberships/${code}/join`}
                  className="shrink-0 rounded-pill bg-accent px-3 py-1.5 text-xs font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Join {formatUsdCents(membershipPriceUsdCents ?? 0)}/mo
                </Link>
              ) : (
                // No payment provider configured. A disabled button with the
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

        {/* Each tab used to be `flex-1`, which makes the COLUMNS equal and
            the visible gaps unequal: "Member-only" fills most of its share
            while "About" leaves air on both sides, so the row reads as
            badly spaced even though the maths is even. Intrinsic widths
            with justify-between put the equal space where the eye actually
            measures it — between the words. The gap is the floor, so a
            long staff-renamed Services label shrinks and truncates instead
            of letting two labels touch. */}
        <div
          className="mt-6 flex items-end justify-between gap-3 md:justify-start md:gap-4"
          role="tablist"
          aria-label="Profile sections"
        >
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
                className="flex min-w-0 flex-col items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-accent md:items-start md:gap-2"
              >
                <span
                  className={`truncate text-[11px] md:text-sm ${
                    isActive ? "font-bold text-accent" : "font-semibold text-text-muted"
                  }`}
                >
                  {label}
                </span>
                <span
                  /* The indicator is the label's own width now. It was a
                     fixed 24px pill centred under words of every length,
                     which pointed at the middle of a tab rather than
                     marking it. */
                  className={`h-0.5 w-full rounded-full ${isActive ? "bg-accent" : "bg-transparent"}`}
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
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1 md:flex-none md:items-start md:gap-2">
      <dd className="text-lg font-bold leading-none text-text md:text-base">{value}</dd>
      <dt className="text-xs text-text-muted md:text-sm">{label}</dt>
    </div>
  );
}

function EmptyTab({ children }: { children: React.ReactNode }) {
  return <p className="py-10 text-center text-sm text-text-muted md:py-12">{children}</p>;
}
