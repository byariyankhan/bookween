import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MobileProfileSkeleton } from "@/components/ui/mobile-page-skeleton";
import { ReaderProfile } from "@/components/profile/reader-profile";
import { WriterProfile } from "@/components/profile/writer-profile";
import { estimateReadMinutesRaw } from "@/lib/feed-format";
import {
  resolveWriterProfileTab,
  type WriterProfileTab,
} from "@/lib/writer-profile-tabs";
import { isOnline } from "@/lib/presence";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { locationLabel } from "@/server/geo";
import { isCheckoutConfigured } from "@/server/payments";
import { getTaxonomyLabelMap } from "@/server/taxonomy";
import { getFriendStatus } from "@/server/friends";
import { getPublishedPostsByAuthor } from "@/server/post-preview";
import { getVerificationCategory } from "@/server/verification-categories";
import { getServicesForUser } from "@/server/writer-services";
import { getSeriesSummariesForUser } from "@/server/series";
import { servicesTabLabel } from "@/lib/writer-services";
import { ORGANIZATION_ID, jsonLdScript } from "@/lib/site-identity";
import { PUBLIC_SITE_URL } from "@/lib/public-site";

// `/id/{code}` is the real-profile URL — there's no @handle/username
// concept and never will be one the user picks themselves; `code` is
// auto-generated from their name at signup (see profile-code.ts). Force-
// dynamic for the same reason as the homepage/bookmarks pages: it queries
// the database, so it can't be prerendered at build time.
export const dynamic = "force-dynamic";

function getProfileActivityStatus(lastSeenAt: Date | string | null) {
  if (isOnline(lastSeenAt)) return { text: "Active now", online: true };
  if (!lastSeenAt) return { text: "Last seen a while ago", online: false };

  const date = typeof lastSeenAt === "string" ? new Date(lastSeenAt) : lastSeenAt;
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 60) return { text: `Active ${minutes}m ago`, online: false };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { text: `Last seen ${hours}h ago`, online: false };
  return {
    text: `Last seen ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
    online: false,
  };
}

// One `postRead` row per (post, user) forever — the write endpoint upserts
// with `ON CONFLICT DO NOTHING`, so `createdAt` is fixed at the first time
// this user read that article and a repeat read never adds a second row.
// That means the fetched set below is already "one row per distinct
// article ever read" with no further de-duplication needed.
//
// "avg reading time" has no real time-on-page tracking anywhere in this
// app — there is no instrumentation for it. Rather than fabricate a
// plausible-looking duration, this reuses the same word-count-based
// estimate already shown as every article card's "X min read" badge
// (estimateReadMinutesRaw), averaged over the articles this reader has
// actually read. It's an honest, real number under the app's one existing
// definition of "reading time" — not a measurement of time actually spent.
async function getReadingActivityStats(userId: string) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const reads = await db
    .selectFrom("postRead")
    .innerJoin("post", "post.id", "postRead.postId")
    .select(["postRead.createdAt", "post.content"])
    .where("postRead.userId", "=", userId)
    .execute();

  const thisMonthReads = reads.filter((row) => new Date(row.createdAt) >= monthStart);

  function averageMinutes(rows: typeof reads) {
    if (rows.length === 0) return 0;
    const total = rows.reduce((sum, row) => sum + estimateReadMinutesRaw(row.content), 0);
    return total / rows.length;
  }

  const readingDaysThisMonth = new Set(
    thisMonthReads.map((row) => new Date(row.createdAt).toDateString()),
  ).size;

  return {
    thisMonth: { articlesRead: thisMonthReads.length, avgMinutes: averageMinutes(thisMonthReads) },
    lifetime: { articlesRead: reads.length, avgMinutes: averageMinutes(reads) },
    readingDaysThisMonth,
  };
}

async function getProfile(code: string) {
  const row = await db
    .selectFrom("profile")
    .innerJoin("user", "user.id", "profile.userId")
    .select([
      "user.id",
      "user.name",
      "user.image",
      "user.lastSeenAt",
      "user.createdAt",
      "profile.bio",
      "profile.about",
      "profile.location",
      "profile.countryCode",
      "profile.regionCode",
      "profile.code",
      "profile.interests",
      "profile.verifiedCategory",
      "profile.membershipPriceUsdCents",
    ])
    .where("profile.code", "=", code)
    .executeTakeFirst();

  return row ?? null;
}

export async function generateMetadata({
  params,
}: PageProps<"/id/[code]">): Promise<Metadata> {
  const { code } = await params;
  const profile = await getProfile(code);

  if (!profile) {
    // Same as /article/[slug]: the status is a real 404 now, and the
    // noindex stays as the cheap second line of defence.
    return { title: "Profile not found", robots: { index: false, follow: false } };
  }

  const description = profile.bio || `${profile.name} on bookween`;

  return {
    // Root layout's title.template ("%s - bookween") already appends the
    // site name — appending it again here duplicated it into "... -
    // bookween - bookween" in the actual <title> tag.
    title: profile.name,
    openGraph: {
      title: profile.name,
      description,
      type: "profile",
      // Only a real uploaded photo — no generic placeholder banner exists
      // to fall back to yet.
      images: profile.image ? [{ url: profile.image }] : undefined,
    },
  };
}

// Same shape as the article route, for the same reason: the existence
// check runs OUTSIDE any Suspense boundary so a profile code nobody holds
// answers a real 404 instead of a 200 with a not-found body. The skeleton
// moved from a route-level loading.tsx to the boundary below, so it still
// streams while the session, posts and follow counts resolve.
export default async function ProfileRoute({
  params,
  searchParams,
}: PageProps<"/id/[code]">) {
  const { code } = await params;
  const profile = await getProfile(code);

  if (!profile) {
    notFound();
  }

  // ?tab= lets another screen link at a specific shelf — 08.05's
  // "Members-only articles" row is the one that needs it. Resolved here
  // rather than read in the client component, so the first render is
  // already the right tab and there is no flash of Articles.
  const tabParam = (await searchParams).tab;
  const initialTab = resolveWriterProfileTab(
    Array.isArray(tabParam) ? tabParam[0] : tabParam,
  );

  return (
    <Suspense fallback={<MobileProfileSkeleton />}>
      <ProfileView profile={profile} initialTab={initialTab} />
    </Suspense>
  );
}

async function ProfileView({
  profile,
  initialTab,
}: {
  profile: NonNullable<Awaited<ReturnType<typeof getProfile>>>;
  initialTab: WriterProfileTab;
}) {
  // No following-count query: how many people a writer follows is private
  // everywhere (founder's rule — mobile never showed it, desktop no
  // longer does).
  // The session is resolved first because the post query needs the VIEWER:
  // which member-only articles carry a chip depends on who is looking, not
  // on whose profile this is.
  const session = await auth.api.getSession({ headers: await headers() });
  const [posts, followerCount] = await Promise.all([
    getPublishedPostsByAuthor(profile.id, session?.user.id ?? null),
    db
      .selectFrom("follow")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("followingId", "=", profile.id)
      .executeTakeFirstOrThrow(),
  ]);

  const isFollowing = session
    ? Boolean(
        await db
          .selectFrom("follow")
          .select("followerId")
          .where("followerId", "=", session.user.id)
          .where("followingId", "=", profile.id)
          .executeTakeFirst(),
      )
    : false;

  const activityStatus = getProfileActivityStatus(profile.lastSeenAt);

  // Reading activity is deliberately public (unlike Bookmarks, which
  // kept private elsewhere) — the product goal is encouraging reading by
  // letting friends see and compare each other's activity, so it's shown to
  // every visitor, not gated to the profile's own owner. Computed fresh on
  // every request (this route is force-dynamic), not cached/batched, so
  // it's always exactly up to date — reflecting a read the moment the
  // article-view ping that creates its `postRead` row lands.
  const isOwnProfile = session?.user.id === profile.id;
  const readingStats = await getReadingActivityStats(profile.id);
  // Interests render with their LIVE labels (founder-editable taxonomy,
  // 0055); code-level labels are the fallback for slugs the DB dropped.
  const taxonomyLabels = await getTaxonomyLabelMap();
  const liveInterestLabels = profile.interests.map(
    (slug: string) => taxonomyLabels.get(slug) ?? slug,
  );
  const friendStatus = await getFriendStatus(session?.user.id, profile.id);

  // Whether the viewer already supports this writer, so the membership card
  // offers Manage rather than telling a member to buy what they have. Only
  // queried for a signed-in visitor on someone else's profile — nobody is a
  // member of themselves, and a logged-out reader has nothing to look up.
  const viewerMembership =
    session && !isOwnProfile
      ? ((
          await db
            .selectFrom("membership")
            .select("status")
            .where("readerId", "=", session.user.id)
            .where("writerId", "=", profile.id)
            .executeTakeFirst()
        )?.status ?? "none")
      : "none";

  // The Reader→Writer role branching: a staff-approved verification (the
  // decide endpoint setting `verifiedCategory`) is exactly what turns an
  // account's public mobile profile from the Reader layout (Add Friend +
  // interests + reading activity) into the Writer layout (Follow + article
  // stats + articles/tabs), per the confirmed interaction matrix — the
  // action shown depends on the *target's* role.
  const isWriter = profile.verifiedCategory !== null;
  // Built from the stored ISO codes, so a corrected place name reaches
  // every profile at once. Falls back to the free text people typed before
  // 0060 — that column is not written any more, but it is what an older
  // account still has.
  const displayLocation = locationLabel(profile.countryCode, profile.regionCode) ?? profile.location;

  // The writer's category-specific badge data (label + meaning) from the
  // DB-managed category row — falls back to a neutral label if the slug
  // somehow has no row (shouldn't happen; 0042 seeds every slug in use).
  const categoryRow = isWriter ? await getVerificationCategory(profile.verifiedCategory!) : null;
  const badge = {
    slug: profile.verifiedCategory ?? "",
    label: categoryRow?.publicLabel ?? "Verified Publisher",
    meaning:
      categoryRow?.meaning ??
      "Bookween has reviewed this publisher's professional background. Verification is not an endorsement of any individual article or opinion.",
  };

  // The writer's curated Books/Portfolio/Services items (0056) — the tab's
  // outbound cards, shared by both breakpoints' writer layouts. The tab
  // label is the automatic badge mapping unless the admin renamed it for
  // this category from the dashboard (0058).
  const services = isWriter ? await getServicesForUser(profile.id) : [];
  const servicesLabel =
    categoryRow?.servicesLabel?.trim() || servicesTabLabel(badge.slug);

  // The writer's article series for the Series tab (0057). A private
  // series (0062) is the writer's own shelf, so a visitor never sees the
  // card at all — only its owner does.
  const seriesList = isWriter
    ? await getSeriesSummariesForUser(profile.id, { includePrivate: isOwnProfile })
    : [];

  // A profile in schema.org terms. The point of it is the credential: a
  // verified writer here is not "an account with a tick" but a person a
  // human reviewer approved in a named category, and hasCredential is the
  // property that says exactly that. Without it, a verified writer's page
  // and any other page look identical to a crawler — which is the whole
  // thing the founder wanted search engines and AI systems to understand.
  //
  // Readers get a ProfilePage with no credential claimed, because none was
  // earned. Saying nothing is the honest default.
  const profileJsonLd = jsonLdScript({
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      "@id": `${PUBLIC_SITE_URL}/id/${encodeURIComponent(profile.code)}#person`,
      name: profile.name,
      url: `${PUBLIC_SITE_URL}/id/${encodeURIComponent(profile.code)}`,
      description: profile.bio ?? undefined,
      image: profile.image ?? undefined,
      address: displayLocation ?? undefined,
      hasCredential: isWriter
        ? {
            "@type": "EducationalOccupationalCredential",
            name: `Bookween verified ${badge.label}`,
            description: badge.meaning,
            credentialCategory: "Publishing verification",
            recognizedBy: { "@id": ORGANIZATION_ID },
          }
        : undefined,
    },
    isPartOf: { "@id": `${PUBLIC_SITE_URL}/#website` },
  });

  return (
    <div className="min-h-screen bg-canvas">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: profileJsonLd }} />
      {isWriter ? (
        <WriterProfile
          userId={profile.id}
          name={profile.name}
          image={profile.image}
          code={profile.code}
          bio={profile.bio}
          about={profile.about}
          location={displayLocation}
          countryCode={profile.countryCode}
          regionCode={profile.regionCode}
          activityText={activityStatus.text}
          isOnline={activityStatus.online}
          isOwnProfile={isOwnProfile}
          isFollowing={isFollowing}
          followerCount={Number(followerCount.count)}
          membershipPriceUsdCents={profile.membershipPriceUsdCents}
          viewerMembership={viewerMembership}
          checkoutAvailable={isCheckoutConfigured()}
          badge={badge}
          posts={posts}
          services={services}
          servicesLabel={servicesLabel}
          initialTab={initialTab}
          seriesList={seriesList}
        />
      ) : (
        <ReaderProfile
          userId={profile.id}
          name={profile.name}
          image={profile.image}
          code={profile.code}
          bio={profile.bio}
          location={displayLocation}
          countryCode={profile.countryCode}
          regionCode={profile.regionCode}
          activityText={activityStatus.text}
          isOnline={activityStatus.online}
          interests={liveInterestLabels}
          isOwnProfile={isOwnProfile}
          friendStatus={friendStatus}
          readingStats={readingStats}
        />
      )}
    </div>
  );
}
