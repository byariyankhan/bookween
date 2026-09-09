import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { locationLabel } from "@/server/geo";
import { getPublishedPostsByAuthor } from "@/server/post-preview";
import { getFriendStatus } from "@/server/friends";
import { isCheckoutConfigured } from "@/server/payments";
import { getReadingActivityStats } from "@/server/reading-activity";
import { getSeriesSummariesForUser } from "@/server/series";
import { getServicesForUser } from "@/server/writer-services";
import { servicesTabLabel } from "@/lib/writer-services";
import { getTaxonomyLabelMap } from "@/server/taxonomy";
import { getVerificationCategory } from "@/server/verification-categories";

// One writer or reader, by their profile code.
//
// The web has no such route, and does not need one: /id/[code] is a server
// component that queries Postgres directly. A native client cannot do that,
// and until now had nowhere to go — every author name on a card, every writer
// in the followed-writers strip and every byline carries `profileHref:
// "/id/{code}"` and led to a screen the app could not build.
//
// The shape here is what /id/[code] renders, not what the profile table holds:
// the resolved location label rather than the two codes, the badge's label and
// meaning rather than a bare slug, the follower count the page shows, and
// whether the CALLER follows them — which is the one field that makes a Follow
// button possible.
//
// A READER's profile is mostly this, and it was missing: the page's reader
// branch draws their interests and their reading activity, and this route
// returned neither. A comment here claimed the statistics were "the account's
// own, rendered only on your own profile" — that was simply wrong. Reading
// activity is deliberately public, the founder's call, because the point is
// letting friends see and compare. Without them a reader's profile on a phone
// ended at "Readers don't publish articles", which is the one thing on it that
// is not their profile.
//
// Deliberately NOT here, matching the page:
//   - the following count. How many people a writer follows is private on this
//     site, and the page has no query for it.
//   - email, and anything else that identifies an account rather than
//     presenting it.
export async function GET(request: Request, { params }: RouteContext<"/api/v1/users/[code]">) {
  const { code } = await params;

  // Optional. A signed-out reader sees the same profile a signed-out visitor
  // sees on the web; a session only adds `isFollowing`.
  const session = await auth.api.getSession({ headers: request.headers });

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

  if (!row) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  // The badge's public wording lives in a DB-managed category row, so it is
  // what an admin renamed it to rather than a constant compiled into a
  // client. The fallbacks are the page's own, for a slug whose row has gone.
  const categoryRow = row.verifiedCategory
    ? await getVerificationCategory(row.verifiedCategory)
    : null;

  const isWriter = Boolean(row.verifiedCategory);
  const isOwnProfile = session?.user.id === row.id;

  const [
    followers,
    isFollowing,
    friendStatus,
    posts,
    readingStats,
    taxonomyLabels,
    services,
    series,
    viewerMembership,
  ] = await Promise.all([
    db
      .selectFrom("follow")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("followingId", "=", row.id)
      .executeTakeFirst(),
    session
      ? db
          .selectFrom("follow")
          .select("followerId")
          .where("followerId", "=", session.user.id)
          .where("followingId", "=", row.id)
          .executeTakeFirst()
          .then((found) => Boolean(found))
      : Promise.resolve(false),
    // The live relationship, computed here rather than guessed by a client.
    // A native profile draws one of four buttons off it, and the mutation
    // routes authorize against this same function — so the button and the
    // action it performs cannot disagree about what the relationship is.
    getFriendStatus(session?.user.id ?? null, row.id),
    // The same cards every other surface renders, so a native profile screen
    // reuses the one card rather than growing a second.
    getPublishedPostsByAuthor(row.id, session?.user.id ?? null),
    // Public on purpose. Shared with the page rather than recomputed here, so
    // the two cannot disagree about what someone has read.
    getReadingActivityStats(row.id),
    // Interests render with their LIVE labels — the taxonomy is admin-editable
    // and takes effect with no deploy, so a label compiled into a client would
    // be the stale one.
    getTaxonomyLabelMap(),
    // A writer's own curated Books/Portfolio/Services items, in the order
    // they added them: it is a curated list, so their ordering is the order.
    isWriter ? getServicesForUser(row.id) : Promise.resolve([]),
    // A PRIVATE series is the writer's own shelf — a visitor never sees the
    // card at all, only its owner does.
    isWriter
      ? getSeriesSummariesForUser(row.id, { includePrivate: isOwnProfile })
      : Promise.resolve([]),
    // Whether the CALLER already supports this writer, so the membership
    // card offers Manage rather than telling a member to buy what they have.
    // Only for a signed-in visitor on someone else's profile: nobody is a
    // member of themselves, and a signed-out reader has nothing to look up.
    session && !isOwnProfile && isWriter
      ? db
          .selectFrom("membership")
          .select("status")
          .where("readerId", "=", session.user.id)
          .where("writerId", "=", row.id)
          .executeTakeFirst()
          .then((found) => found?.status ?? "none")
      : Promise.resolve("none"),
  ]);

  return NextResponse.json({
    id: row.id,
    code: row.code,
    name: row.name,
    image: row.image,
    bio: row.bio ?? "",
    about: row.about ?? "",
    location: locationLabel(row.countryCode, row.regionCode) ?? row.location ?? null,
    joinedAt: new Date(row.createdAt).toISOString(),
    // The instant, never a formatted string: whether someone counts as
    // "Online" is a rule the client applies to a timestamp, and one baked
    // server-side could not be re-evaluated as the seconds passed.
    lastSeenAt: row.lastSeenAt ? new Date(row.lastSeenAt).toISOString() : null,
    // A writer is an account with a verification category. Everyone else is a
    // reader, and readers are not followable — POST /api/follow refuses them
    // with "Only writers can be followed".
    isWriter,
    badge: row.verifiedCategory
      ? {
          slug: row.verifiedCategory,
          label: categoryRow?.publicLabel ?? "Verified Publisher",
          meaning:
            categoryRow?.meaning ??
            "Bookween has reviewed this publisher's professional background. " +
              "Verification is not an endorsement of any individual article or opinion.",
        }
      : null,
    followers: Number(followers?.count ?? 0),
    isFollowing,
    // "none" | "pending-sent" | "pending-received" | "friends". Always
    // "none" for a signed-out reader and for your own profile.
    friendStatus,
    membershipPriceUsdCents: row.membershipPriceUsdCents ?? null,
    // Slug AND label: the app draws the label and has no taxonomy of its own,
    // and a slug the taxonomy has dropped falls back to itself rather than
    // vanishing from someone's profile.
    interests: (row.interests ?? []).map((slug: string) => ({
      slug,
      label: taxonomyLabels.get(slug) ?? slug,
    })),
    readingStats,
    // ---- the writer half -------------------------------------------------
    //
    // Empty for a reader, and that is the branch itself: `verifiedCategory`
    // is what turns an account's profile from the reader layout (Add Friend,
    // interests, reading activity) into the writer layout (Follow, article
    // stats, tabs). A client reads `isWriter` and draws one or the other.
    //
    // `posts` carries both halves of the Articles/Member-only split — each
    // card's own `visibility` says which shelf it belongs on, exactly as the
    // page filters it — so there is no second request for the second tab.
    services,
    // The tab's label is the automatic mapping for the writer's category
    // unless an admin renamed it for that category from the dashboard.
    servicesLabel:
      categoryRow?.servicesLabel?.trim() || servicesTabLabel(row.verifiedCategory ?? ""),
    series,
    // "none" | "active" | … — what the viewer's own membership with this
    // writer is, so the card can say Manage instead of Subscribe.
    viewerMembership,
    // Whether money can actually move. A Subscribe button on a site with no
    // payment provider configured is a button that cannot work.
    checkoutAvailable: isCheckoutConfigured(),
    posts,
  });
}
