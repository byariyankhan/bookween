import { generateHTML } from "@tiptap/html";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { languageTagFor, textDirectionFor } from "@/lib/languages";
import { isRenderableInOgCard } from "@/server/og-fonts";
import { jsonLdScript } from "@/lib/site-identity";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { articleCoverAlt } from "@/lib/media-keys";
import { EngagementBar } from "@/components/article/engagement-bar";
import { MembersOnlyBadge } from "@/components/article/members-only-badge";
import { MembershipPaywall } from "@/components/article/membership-paywall";
import { isMemberOfWriter } from "@/server/membership-access";
import { WriterBadge } from "@/components/verification/writer-badge";
import { ArticleOwnerMenu } from "@/components/article/article-owner-menu";
import { MobileArticleReading } from "@/components/article/mobile-article-reading";
import { RelatedArticles } from "@/components/article/related-articles";
import { ReadProgressTracker } from "@/components/article/read-progress-tracker";
import { ViewTracker } from "@/components/article/view-tracker";
import { CommentSection } from "@/components/comments/comment-section";
import { FollowButton } from "@/components/relationships/follow-button";
import { ArticleCard } from "@/components/feed/post-card";
import { Navbar } from "@/components/navigation/navbar";
import { UserAvatar } from "@/components/ui/user-avatar";
import { colorForId, estimateReadMinutes } from "@/lib/feed-format";
import { slugLookupCandidates } from "@/lib/slugify";
import { getInitials } from "@/lib/user-display";
import { teaserFromContent, tiptapExtensions } from "@/lib/tiptap-content";
import { auth } from "@/server/auth";
import { isVerifiedContentCrawler } from "@/server/crawler-verify";
import { getCommentsForPost } from "@/server/comments";
import { db } from "@/server/db/client";
import { getSuggestedPosts } from "@/server/post-preview";

async function getPublishedPost(rawSlug: string) {
  const post = await db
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
      "post.coverImageUrl",
      "post.coverImageCredit",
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
      "profile.code as authorCode",
      "profile.membershipPriceUsdCents as authorMembershipPriceUsdCents",
      "profile.verifiedCategory as authorBadgeSlug",
    ])
    .where("post.slug", "in", slugLookupCandidates(rawSlug))
    .where("post.publishedAt", "is not", null)
    .executeTakeFirst();

  return post ?? null;
}

const OG_TITLE_MAX_LENGTH = 100;

// The stored title itself is untouched — only what's shown in the <title>
// tag and social-share cards is capped, since a title long enough to need
// this would already get cut off (usually mid-word) by the platforms
// rendering the preview anyway.
function truncateForMetadata(title: string, maxLength = OG_TITLE_MAX_LENGTH): string {
  if (title.length <= maxLength) return title;

  const truncated = title.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(" ");
  return `${(lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated).trimEnd()}…`;
}

export async function generateMetadata({
  params,
}: PageProps<"/article/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPost(slug);

  if (!post) {
    // A route-level loading.tsx flushes the shell before the page runs, so
    // notFound() here can swap the UI but can no longer change the status —
    // this answers 200 with a not-found body, a soft 404. The skeleton is a
    // designed feature and worth keeping, so the SEO harm is removed at the
    // other end instead: tell crawlers not to index it. (Proven, not
    // assumed: removing loading.tsx restores a real 404, and putting
    // notFound() in this function does not.)
    return { title: "Article not found", robots: { index: false, follow: false } };
  }

  const displayTitle = truncateForMetadata(post.title);
  // A subtitle is optional, and an article without one had no meta
  // description at all — leaving Google to compose one from whatever text it
  // finds first. The excerpt is already computed and stored at publish, so
  // there is a real first paragraph to use instead of nothing.
  const description = post.subtitle ?? post.excerpt ?? undefined;

  return {
    // Root layout's title.template ("%s - bookween") appends the site name
    // itself — appending it again here duplicated it into "... - bookween -
    // bookween" in the actual <title> tag (a pre-existing bug, not
    // introduced by the truncation above; fixed while in this code).
    title: displayTitle,
    description,
    // The canonical URL, so ?src=profile (the profile-entry locked view)
    // never indexes as a duplicate of the article itself.
    alternates: { canonical: `/article/${post.slug}` },
    // Google's own paywalled-content guidance: `noarchive` keeps the full
    // text served to verified crawlers out of public caches.
    robots: post.visibility === "members" ? { noarchive: true } : undefined,
    openGraph: {
      // Facebook and LinkedIn read og:locale to render the preview; without
      // it a Bengali article is previewed as if it were English.
      locale: languageTagFor(post.language),
      title: displayTitle,
      description,
      type: "article",
      images: [ogImageFor(post)],
    },
    // Without this X renders a small thumbnail beside the text instead of
    // the full-width card, however good the image is.
    twitter: { card: "summary_large_image", title: displayTitle, images: [ogImageFor(post).url] },
  };
}

// Which image a shared link shows, in order of what is actually best:
//
// 1. the article's own cover, when it has one;
// 2. a generated card with its title, author and badge — but only when the
//    text it would draw is in a script satori renders correctly. It does no
//    complex shaping, so Bengali and every other Indic script come out with
//    the vowels in the wrong place (see og-fonts.ts, and the render that
//    caught it);
// 3. the brand image.
//
// Before this, articles with no cover were shared with NO image at all:
// generateMetadata replaces the whole openGraph object, so the site-wide
// fallback in layout.tsx never reached them.
function ogImageFor(post: {
  slug: string;
  coverImageUrl: string | null;
  title: string;
  authorName: string;
}): { url: string } {
  if (post.coverImageUrl) return { url: post.coverImageUrl };
  if (isRenderableInOgCard(post.title, post.authorName)) {
    return { url: `/og/article/${encodeURIComponent(post.slug)}` };
  }
  return { url: "/bookween-og-image.png" };
}

// schema.org Article JSON-LD. `isAccessibleForFree: false` + the
// `hasPart` selector is Google's sanctioned way to serve full paywalled
// content to its verified crawler without it counting as cloaking — and
// it's good structured data for public posts anyway.
function articleJsonLd(post: {
  slug: string;
  title: string;
  subtitle: string | null;
  excerpt: string | null;
  coverImageUrl: string | null;
  publishedAt: Date | null;
  updatedAt: Date | null;
  language: string | null;
  primaryCategory: string | null;
  authorName: string;
  authorCode: string | null;
  visibility: "public" | "members";
}) {
  // `||`, not `??` — see the matching note in layout.tsx.
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const isMembers = post.visibility === "members";
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.subtitle ?? post.excerpt ?? undefined,
    image: post.coverImageUrl ? [post.coverImageUrl] : undefined,
    datePublished: post.publishedAt ? new Date(post.publishedAt).toISOString() : undefined,
    mainEntityOfPage: `${siteUrl}/article/${encodeURIComponent(post.slug)}`,
    // @id, not just a url: it makes this the SAME Person the profile page
    // describes (with the verification credential on it) rather than a
    // name that happens to match. That link is what carries "a reviewed
    // writer wrote this" from the profile onto every article.
    author: {
      "@type": "Person",
      "@id": post.authorCode ? `${siteUrl}/id/${post.authorCode}#person` : undefined,
      name: post.authorName,
      url: post.authorCode ? `${siteUrl}/id/${post.authorCode}` : undefined,
    },
    publisher: { "@id": `${siteUrl}/#organization` },
    isPartOf: { "@id": `${siteUrl}/#website` },
    // A BCP-47 tag, not our internal id: schema.org means "bn" here, and
    // "bengali" is not a language code any consumer understands.
    inLanguage: languageTagFor(post.language),
    articleSection: post.primaryCategory ?? undefined,
    dateModified: post.updatedAt ? new Date(post.updatedAt).toISOString() : undefined,
    isAccessibleForFree: !isMembers,
    hasPart: isMembers
      ? {
          "@type": "WebPageElement",
          isAccessibleForFree: false,
          cssSelector: ".paywalled-content",
        }
      : undefined,
  };
  // `<` escaped so user-authored titles can never break out of the
  // <script> tag (the standard JSON-LD injection guard).
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}

export default async function ArticleRoute({ params }: PageProps<"/article/[slug]">) {
  const { slug } = await params;
  const post = await getPublishedPost(slug);

  if (!post) {
    notFound();
  }

  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });

  const publishedDate = post.publishedAt
    ? new Date(post.publishedAt).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  // The trail Google draws under a result instead of the raw URL. Only two
  // rungs, because there is honestly only one: an article's category page
  // does not exist to link to, so inventing a middle step would point at a
  // 404 and Google drops the whole breadcrumb when a rung does not resolve.
  const breadcrumbJsonLd = jsonLdScript({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Bookween", item: PUBLIC_SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: post.title,
        item: `${PUBLIC_SITE_URL}/article/${encodeURIComponent(post.slug)}`,
      },
    ],
  });

  const jsonLd = (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: articleJsonLd(post) }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJsonLd }} />
    </>
  );

  // The writer already told us the language when they published; the page
  // was still declaring the site default. Marking the article subtree
  // rather than <html> is deliberate and more truthful: the navbar and
  // buttons around it really are English, only the article is not.
  //
  // This is mostly not an SEO lever — Google works out language from the
  // text itself. It matters because a screen reader currently pronounces
  // Bengali with English phonetics, because browsers pick fonts and line
  // breaking from it, and because an Arabic article without dir="rtl"
  // renders with its punctuation on the wrong side.
  const langTag = languageTagFor(post.language);
  const langDir = textDirectionFor(post.language);

  // Member-only enforcement, server-side: a locked viewer only ever
  // receives the teaser blocks of the document (teaserFromContent) — the
  // rest is never generateHTML'd or serialized, so there is nothing to
  // "unhide" with dev tools.
  //
  // ONE locked presentation, deliberately. This used to branch on a
  // ?src=profile query parameter: arriving from the writer's profile gave
  // the designed locked page, and arriving from anywhere else gave the
  // reading page with a popup five seconds in. Whether a reader met the
  // wall, and when, depended on which link they had followed — and one
  // path handed over five seconds of the article first. The lock now looks
  // the same however the page was reached.
  //
  // Who reads it: the author, and anyone with an active membership to the
  // author. Nobody can buy one yet, so today that set is the author alone —
  // but the check is the real one, not a stand-in, and the day payments
  // exist it needs no change.
  //
  // Verified search/answer crawlers (IP-verified, never UA-alone — see
  // crawler-verify.ts) read the full text so member-only posts rank and
  // get cited on their whole content; the JSON-LD above declares the
  // paywall, which is what makes that sanctioned rather than cloaking.
  // Only checked when it would matter, so ordinary readers never pay the
  // verification round trip.
  // Kept separate from the read check on purpose: this one answers "is this
  // mine" (it gates the owner menu), and membership answers "may I read it".
  // They coincide today only because nobody else can be a member yet.
  const isAuthor = session?.user.id === post.authorId;
  const isMember = await isMemberOfWriter(session?.user.id ?? null, post.authorId);
  const crawlerUnlocked =
    post.visibility === "members" && !isMember && (await isVerifiedContentCrawler(requestHeaders));
  const isLockedViewer = post.visibility === "members" && !isMember && !crawlerUnlocked;
  // The badge tells the reader which side of that line they are on. It only
  // appears on a member-only post, so an ordinary article carries nothing.
  const membersBadgeVariant =
    post.visibility === "members" ? (isLockedViewer ? "locked" : "member") : null;
  const isBookmarked = session
    ? Boolean(
        await db
          .selectFrom("bookmark")
          .select("postId")
          .where("userId", "=", session.user.id)
          .where("postId", "=", post.id)
          .executeTakeFirst(),
      )
    : false;

  const reaction = session
    ? ((
        await db
          .selectFrom("postReaction")
          .select("value")
          .where("userId", "=", session.user.id)
          .where("postId", "=", post.id)
          .executeTakeFirst()
      )?.value ?? null)
    : null;

  const isFollowing = session
    ? Boolean(
        await db
          .selectFrom("follow")
          .select("followerId")
          .where("followerId", "=", session.user.id)
          .where("followingId", "=", post.authorId)
          .executeTakeFirst(),
      )
    : false;

  const { comments, totalCount: commentCount } = await getCommentsForPost(
    post.id,
    session?.user.id ?? null,
  );
  // Related-articles rail obeys the reader's hard language filter, same
  // as the home feed (it's a suggestion surface).
  const viewerLanguages = session
    ? (
        await db
          .selectFrom("profile")
          .select("languages")
          .where("userId", "=", session.user.id)
          .executeTakeFirst()
      )?.languages
    : undefined;
  // 'Show again' control state: has this reader read the post (it's
  // resting from their feed), and did they already restore it?
  let feedRestState: "resting" | "restored" | null = null;
  if (session && session.user.id !== post.authorId) {
    const [readRow, prefRow] = await Promise.all([
      db.selectFrom("postRead").select("userId").where("postId", "=", post.id).where("userId", "=", session.user.id).executeTakeFirst(),
      db.selectFrom("feedPreference").select("state").where("postId", "=", post.id).where("userId", "=", session.user.id).executeTakeFirst(),
    ]);
    if (prefRow?.state === "restore") feedRestState = "restored";
    else if (readRow) feedRestState = "resting";
  }
  // 7 fetched: mobile's See-more expands 3 → 7 (RelatedArticles); the
  // desktop rail keeps showing its usual first 4.
  const suggestedPosts = await getSuggestedPosts(
    post.id,
    7,
    viewerLanguages && viewerLanguages.length > 0 ? viewerLanguages : undefined,
  );
  // `||`, not `??` — see the matching note in layout.tsx.
  const shareUrl = `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/article/${post.slug}`;

  // Locked (feed-path) viewers get only the teaser blocks rendered — the
  // full document never reaches this render for them.
  const html = generateHTML(
    isLockedViewer ? teaserFromContent(post.content) : (post.content as object),
    tiptapExtensions,
  );
  const readMinutes = estimateReadMinutes(post.content);
  const currentUser = session
    ? {
        id: session.user.id,
        name: session.user.name,
        initials: getInitials(session.user.name),
        color: colorForId(session.user.id),
        image: session.user.image,
      }
    : null;

  // Only the declared fields — the raw `post` row also carries `content`,
  // and a client-component prop is serialized wholesale into the page
  // payload, which for a locked viewer would hand over the very document
  // the teaser is protecting.
  const clientPost = {
    id: post.id,
    title: post.title,
    coverImageUrl: post.coverImageUrl,
    coverImageCredit: post.coverImageCredit,
    authorId: post.authorId,
    authorName: post.authorName,
    authorImage: post.authorImage,
    authorCode: post.authorCode,
    authorBadgeSlug: post.authorBadgeSlug,
    viewCount: post.viewCount,
  };

  return (
    <div
      className="mobile-page-no-nav-offset min-h-screen bg-canvas"
      lang={langTag}
      dir={langDir}
    >
      {jsonLd}
      {/* A teaser view isn't a read — no view ping, so a paywalled glance
          never counts toward the author's qualified views/earnings (and a
          crawler's unlocked fetch isn't a read either). */}
      {!isLockedViewer && !crawlerUnlocked && <ViewTracker postId={post.id} />}
      {!isLockedViewer && !crawlerUnlocked && <ReadProgressTracker postId={post.id} />}
      <div className="hidden md:block">
        <Navbar />
      </div>
      <MobileArticleReading
        post={clientPost}
        html={html}
        paywall={
          isLockedViewer ? (
            <MembershipPaywall
              writerName={post.authorName}
              writerHref={post.authorCode ? `/id/${post.authorCode}` : null}
              priceUsdCents={post.authorMembershipPriceUsdCents}
            />
          ) : null
        }
        membersBadge={membersBadgeVariant}
        publishedDate={publishedDate}
        readMinutes={readMinutes}
        initiallyFollowing={isFollowing}
        initiallyBookmarked={isBookmarked}
        shareUrl={shareUrl}
        ownerMenu={isAuthor ? <ArticleOwnerMenu postId={post.id} articleTitle={post.title} /> : null}
        footer={
          <>
            <div className="px-4">
              <EngagementBar
                postId={post.id}
                initialLikeCount={post.likeCount}
                initialReaction={reaction}
                initiallyBookmarked={isBookmarked}
                commentCount={commentCount}
                shareUrl={shareUrl}
                shareTitle={post.title}
                feedRestState={feedRestState}
              />
            </div>
            <div id="comments">
              <CommentSection
                articleId={post.id}
                initialComments={comments}
                currentUser={currentUser}
              />
            </div>
            {suggestedPosts.length > 0 && (
              // pb clears the fixed mobile comment composer bar (~56px +
              // safe area) so See more / the last card never sit under it.
              <div className="px-4 pb-24 pt-2">
                <RelatedArticles posts={suggestedPosts} />
              </div>
            )}
          </>
        }
      />
      <main className="mx-auto hidden max-w-[1200px] px-6 py-12 md:block">
        <div className="grid items-start gap-10 min-[1180px]:grid-cols-[minmax(0,var(--size-article-content))_var(--size-related-sidebar)]">
          <div className="mx-auto w-full min-w-0 max-w-[var(--size-article-content)] min-[1180px]:mx-0">
            <h1 className="text-[26px] font-bold leading-tight text-text sm:text-[32px]">
              {post.title}
            </h1>
            {post.subtitle && <p className="mt-3 text-xl text-text-muted">{post.subtitle}</p>}

            <div className="mt-4 flex items-center gap-3 border-b border-border py-3">
              {post.authorCode ? (
                <Link
                  href={`/id/${post.authorCode}`}
                  aria-label={`${post.authorName}'s profile`}
                  className="shrink-0 rounded-full transition-opacity hover:opacity-80"
                >
                  <UserAvatar
                    name={post.authorName}
                    image={post.authorImage}
                    color={colorForId(post.authorId)}
                    className="size-10 text-sm"
                  />
                </Link>
              ) : (
                <UserAvatar
                  name={post.authorName}
                  image={post.authorImage}
                  color={colorForId(post.authorId)}
                  className="size-10 shrink-0 text-sm"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-semibold text-text">
                  {post.authorCode ? (
                    <Link href={`/id/${post.authorCode}`} className="hover:underline">
                      {post.authorName}
                    </Link>
                  ) : (
                    post.authorName
                  )}
                  <WriterBadge slug={post.authorBadgeSlug} />
                  <FollowButton
                    userId={post.authorId}
                    initiallyFollowing={isFollowing}
                    variant="compact"
                  />
                </p>
                <p className="mt-0.5 text-xs text-text-muted">
                  {post.viewCount.toLocaleString()} views
                  {publishedDate ? ` · ${publishedDate}` : ""} · {estimateReadMinutes(post.content)} min read
                </p>
              </div>
              {isAuthor && <ArticleOwnerMenu postId={post.id} articleTitle={post.title} />}
            </div>

            {post.coverImageUrl && (
              <figure className="mt-6">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL */}
                  <img
                    src={post.coverImageUrl}
                    alt={articleCoverAlt(post.title)}
                    className="h-[380px] w-full rounded-2xl object-cover"
                  />
                  {membersBadgeVariant && (
                    <span className="absolute bottom-3 left-3">
                      <MembersOnlyBadge variant={membersBadgeVariant} />
                    </span>
                  )}
                </div>
                {post.coverImageCredit && (
                  <figcaption className="mt-2 text-xs text-text-muted">
                    Image: {post.coverImageCredit}
                  </figcaption>
                )}
              </figure>
            )}

            <div className="relative">
              <div
                data-article-body
                className={`prose-editor mt-8 text-base leading-[1.8] text-body${post.visibility === "members" ? " paywalled-content" : ""}`}
                dangerouslySetInnerHTML={{ __html: html }}
              />
              {isLockedViewer && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-canvas"
                />
              )}
            </div>

            {/* Desktop gets the same card as mobile. It used to get nothing
                but a body that stopped mid-sentence — the popup this
                replaced was mobile-only. */}
            {isLockedViewer && (
              <MembershipPaywall
                writerName={post.authorName}
                writerHref={post.authorCode ? `/id/${post.authorCode}` : null}
                priceUsdCents={post.authorMembershipPriceUsdCents}
              />
            )}

            <EngagementBar
              postId={post.id}
              initialLikeCount={post.likeCount}
              initialReaction={reaction}
              initiallyBookmarked={isBookmarked}
              commentCount={commentCount}
              shareUrl={shareUrl}
              shareTitle={post.title}
              feedRestState={feedRestState}
            />

            <div id="comments">
              <CommentSection
                articleId={post.id}
                initialComments={comments}
                currentUser={currentUser}
              />
            </div>
          </div>

          {suggestedPosts.length > 0 && (
            <aside className="w-full min-[1180px]:sticky min-[1180px]:top-[104px] min-[1180px]:max-h-[calc(100vh-128px)] min-[1180px]:overflow-y-auto min-[1180px]:pr-1">
              <h2 className="text-base font-bold text-text">Related Articles</h2>
              <div className="mt-4 space-y-5">
                {suggestedPosts.slice(0, 4).map((suggested) => (
                  <ArticleCard key={suggested.id} post={suggested} />
                ))}
              </div>
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}
