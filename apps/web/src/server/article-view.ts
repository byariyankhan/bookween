// Everything the reading screen needs, assembled once.
//
// This used to live inside app/(public)/article/[slug]/page.tsx, and it stayed
// there for as long as a browser was the only thing that read an article. A
// native client cannot use the page: a server component emits HTML and nothing
// a phone can parse, so the most important screen in the product had no API at
// all.
//
// Copying the assembly into a route would have been quicker and is exactly the
// drift the contract package exists to prevent — two readers of the same
// article, diverging quietly, with the web right and the app subtly wrong. So
// the page and the route call this, and there is one answer to "what is on the
// reading screen".
//
// What deliberately did NOT move: the JSON-LD, the breadcrumbs and the
// metadata. They are page concerns, they are not part of what a reader sees,
// and an app has no use for them.

import { generateHTML } from "@tiptap/html";
import { colorForId, estimateReadMinutes } from "@/lib/feed-format";
import { languageTagFor, textDirectionFor } from "@/lib/languages";
import { isOnline } from "@/lib/presence";
import { slugLookupCandidates } from "@/lib/slugify";
import { teaserFromContent, tiptapExtensions } from "@/lib/tiptap-content";
import { getInitials } from "@/lib/user-display";
import { getCommentsForPost } from "@/server/comments";
import { isVerifiedContentCrawler } from "@/server/crawler-verify";
import { db } from "@/server/db/client";
import { isMemberOfWriter } from "@/server/membership-access";
import { isCheckoutConfigured } from "@/server/payments";
import { getSuggestedPosts } from "@/server/post-preview";

// 7 fetched: below 1180px the See-more list expands 3 -> 7; the sticky rail
// above that keeps showing its usual first 4.
const SUGGESTED_COUNT = 7;

/**
 * Look the article up by slug, or by id.
 *
 * The page only ever passes a slug — that is what its URL carries, and adding
 * an id branch there would make /article/<uuid> start resolving where it
 * returns 404 today. The id form exists for the API, where a push notification
 * or a deep link legitimately carries an id and no slug.
 */
export type ArticleLookup = { slug: string } | { id: string };

async function findPublishedPost(lookup: ArticleLookup) {
  let query = db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "user.id")
    .select([
      "post.id",
      "post.slug",
      "post.title",
      "post.subtitle",
      "post.excerpt",
      "post.content",
      "post.categoryTags",
      "post.keywords",
      "post.coverImageUrl",
      "post.coverImageCredit",
      "post.coverImageAlt",
      "post.likeCount",
      "post.viewCount",
      "post.publishedAt",
      "post.updatedAt",
      "post.language",
      "post.primaryCategory",
      "post.visibility",
      "user.id as authorId",
      "user.name as authorName",
      "user.image as authorImage",
      "user.lastSeenAt as authorLastSeenAt",
      "profile.code as authorCode",
      "profile.membershipPriceUsdCents as authorMembershipPriceUsdCents",
      "profile.verifiedCategory as authorBadgeSlug",
    ])
    .where("post.publishedAt", "is not", null);

  query =
    "slug" in lookup
      ? query.where("post.slug", "in", slugLookupCandidates(lookup.slug))
      : query.where("post.id", "=", lookup.id);

  return (await query.executeTakeFirst()) ?? null;
}

export type PublishedPost = NonNullable<Awaited<ReturnType<typeof findPublishedPost>>>;

/** The lookup on its own, for the page's `notFound()` check before anything is flushed. */
export async function findPublishedPostBySlug(slug: string): Promise<PublishedPost | null> {
  return findPublishedPost({ slug });
}

export type ArticleViewer = {
  isAuthor: boolean;
  isMember: boolean;
  /** A verified search or answer crawler reading a member-only post in full. */
  crawlerUnlocked: boolean;
  /** True when this reader gets the teaser and nothing else. */
  isLocked: boolean;
  isFollowingAuthor: boolean;
  isBookmarked: boolean;
  reaction: "like" | "dislike" | null;
  /**
   * A teaser view is not a read, and neither is a crawler's unlocked fetch —
   * so a paywalled glance never counts toward the author's qualified views.
   */
  shouldTrackView: boolean;
  shouldTrackReadProgress: boolean;
};

export type ArticleView = {
  post: PublishedPost;
  /** The document this reader may see: the whole thing, or only the teaser blocks. */
  content: object;
  readMinutes: number;
  publishedDate: string | null;
  /**
   * Both are `undefined` when the writer left the language unset, which is what
   * the page wants — `lang={undefined}` sets no attribute at all. The API maps
   * them to null so the JSON always carries the key.
   */
  langTag: string | undefined;
  langDir: "rtl" | undefined;
  membersBadge: "locked" | "member" | null;
  shareUrl: string;
  viewer: ArticleViewer;
  paywall: {
    writerName: string;
    writerHref: string | null;
    writerCode: string | null;
    priceUsdCents: number | null;
    checkoutAvailable: boolean;
    returnPath: string;
  } | null;
  comments: Awaited<ReturnType<typeof getCommentsForPost>>;
  suggestedPosts: Awaited<ReturnType<typeof getSuggestedPosts>>;
  currentUser: {
    id: string;
    name: string;
    initials: string;
    // The avatar palette is a 1-12 union, not a number: widening it here made
    // the comment section reject its own currentUser prop.
    color: ReturnType<typeof colorForId>;
    image: string | null;
  } | null;
};

/**
 * Assemble the reading screen for one article and one reader.
 *
 * `post` is passed in rather than looked up here because the page has already
 * fetched it — that single indexed lookup is what lets its `notFound()` set a
 * real 404 status before a byte is flushed, and doing it twice would undo the
 * reason that code is shaped the way it is.
 */
export async function loadArticleView({
  post,
  session,
  requestHeaders,
}: {
  post: PublishedPost;
  session: { user: { id: string; name: string; image?: string | null } } | null;
  requestHeaders: Headers;
}): Promise<ArticleView> {
  const viewerId = session?.user.id ?? null;

  // Member-only enforcement, server-side: a locked reader only ever receives
  // the teaser blocks of the document (teaserFromContent) — the rest is never
  // rendered or serialised, so there is nothing to "unhide" with dev tools, and
  // nothing to read out of the JSON response either.
  //
  // ONE locked presentation, deliberately. This used to branch on a ?src=profile
  // query parameter: arriving from the writer's profile gave the designed locked
  // page, and arriving from anywhere else gave the reading page with a popup
  // five seconds in. Whether a reader met the wall, and when, depended on which
  // link they had followed — and one path handed over five seconds of the
  // article first. The lock looks the same however the article was reached.
  //
  // Who reads it: the author, and anyone with an active membership to the
  // author. Nobody can buy one yet, so today that set is the author alone — but
  // the check is the real one, not a stand-in, and the day payments exist it
  // needs no change.
  //
  // isAuthor is kept separate from the read check on purpose: this one answers
  // "is this mine" (it gates the owner menu), and membership answers "may I
  // read it". They coincide today only because nobody else can be a member yet.
  const isAuthor = viewerId === post.authorId;
  const isMember = await isMemberOfWriter(viewerId, post.authorId);
  // Verified search/answer crawlers (IP-verified, never UA-alone — see
  // crawler-verify.ts) read the full text so member-only posts rank and get
  // cited on their whole content; the page's JSON-LD declares the paywall,
  // which is what makes that sanctioned rather than cloaking. Only asked when
  // it would matter, so an ordinary reader never pays the verification round
  // trip.
  const crawlerUnlocked =
    post.visibility === "members" && !isMember && (await isVerifiedContentCrawler(requestHeaders));
  const isLocked = post.visibility === "members" && !isMember && !crawlerUnlocked;

  const [isBookmarked, reaction, isFollowingAuthor] = await Promise.all([
    viewerId
      ? db
          .selectFrom("bookmark")
          .select("postId")
          .where("userId", "=", viewerId)
          .where("postId", "=", post.id)
          .executeTakeFirst()
          .then(Boolean)
      : Promise.resolve(false),
    viewerId
      ? db
          .selectFrom("postReaction")
          .select("value")
          .where("userId", "=", viewerId)
          .where("postId", "=", post.id)
          .executeTakeFirst()
          .then((row) => row?.value ?? null)
      : Promise.resolve(null),
    viewerId
      ? db
          .selectFrom("follow")
          .select("followerId")
          .where("followerId", "=", viewerId)
          .where("followingId", "=", post.authorId)
          .executeTakeFirst()
          .then(Boolean)
      : Promise.resolve(false),
  ]);

  const comments = await getCommentsForPost(post.id, viewerId);

  // The related rail obeys the reader's hard language filter, same as the home
  // feed — it is a suggestion surface, not the article itself.
  const viewerLanguages = viewerId
    ? (
        await db
          .selectFrom("profile")
          .select("languages")
          .where("userId", "=", viewerId)
          .executeTakeFirst()
      )?.languages
    : undefined;

  const suggestedPosts = await getSuggestedPosts(
    post.id,
    SUGGESTED_COUNT,
    viewerLanguages && viewerLanguages.length > 0 ? viewerLanguages : undefined,
  );

  // `||`, not `??` — an unset Docker build ARG becomes an empty string, which
  // `??` does not fall through for. See layout.tsx.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  return {
    post,
    // A locked reader's document never leaves this function whole: only the
    // teaser blocks are returned, so there is nothing to reveal by deleting the
    // paywall in dev tools or by reading the JSON response.
    content: isLocked ? teaserFromContent(post.content) : (post.content as object),
    readMinutes: estimateReadMinutes(post.content),
    publishedDate: post.publishedAt
      ? new Date(post.publishedAt).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : null,
    // The writer already told us the language when they published. Marking the
    // article subtree rather than the whole document is deliberate and more
    // truthful: the navbar and buttons around it really are English, only the
    // article is not.
    //
    // This is mostly not an SEO lever — Google works out language from the text
    // itself. It matters because a screen reader otherwise pronounces Bengali
    // with English phonetics, because browsers pick fonts and line breaking
    // from it, and because an Arabic article without dir="rtl" renders with its
    // punctuation on the wrong side. A native app needs the same two values for
    // exactly the same three reasons.
    langTag: languageTagFor(post.language),
    langDir: textDirectionFor(post.language),
    // The badge only appears on a member-only post; an ordinary article carries
    // nothing.
    membersBadge: post.visibility === "members" ? (isLocked ? "locked" : "member") : null,
    shareUrl: `${siteUrl}/article/${post.slug}`,
    viewer: {
      isAuthor,
      isMember,
      crawlerUnlocked,
      isLocked,
      isFollowingAuthor,
      isBookmarked,
      reaction,
      shouldTrackView: !isLocked && !crawlerUnlocked,
      shouldTrackReadProgress: !isLocked && !crawlerUnlocked,
    },
    paywall: isLocked
      ? {
          writerName: post.authorName,
          writerHref: post.authorCode ? `/id/${post.authorCode}` : null,
          writerCode: post.authorCode,
          priceUsdCents: post.authorMembershipPriceUsdCents,
          checkoutAvailable: isCheckoutConfigured(),
          returnPath: `/article/${encodeURIComponent(post.slug)}`,
        }
      : null,
    comments,
    suggestedPosts,
    currentUser: session
      ? {
          id: session.user.id,
          name: session.user.name,
          initials: getInitials(session.user.name),
          color: colorForId(session.user.id),
          image: session.user.image ?? null,
        }
      : null,
  };
}

/** The same HTML the web renders, for a caller that wants it rather than the document. */
export function renderArticleHtml(content: object): string {
  return generateHTML(content, tiptapExtensions);
}

/** The byline block, shared by the page's client props and the API response. */
export function articleAuthor(post: PublishedPost) {
  return {
    id: post.authorId,
    name: post.authorName,
    image: post.authorImage,
    isOnline: isOnline(post.authorLastSeenAt),
    code: post.authorCode,
    badgeSlug: post.authorBadgeSlug,
  };
}

export { findPublishedPost };
