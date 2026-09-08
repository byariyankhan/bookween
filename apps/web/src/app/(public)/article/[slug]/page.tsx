import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MobileArticleSkeleton } from "@/components/ui/mobile-page-skeleton";
import { languageTagFor } from "@/lib/languages";
import { isRenderableInOgCard } from "@/server/og-fonts";
import { jsonLdScript } from "@/lib/site-identity";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { EngagementBar } from "@/components/article/engagement-bar";
import { MembershipPaywall } from "@/components/article/membership-paywall";
import { ArticleOwnerMenu } from "@/components/article/article-owner-menu";
import { ArticleReading } from "@/components/article/article-reading";
import { ReadProgressTracker } from "@/components/article/read-progress-tracker";
import { ViewTracker } from "@/components/article/view-tracker";
import { CommentSection } from "@/components/comments/comment-section";
import { Navbar } from "@/components/navigation/navbar";
import { metaDescriptionFrom } from "@/lib/seo";
import { auth } from "@/server/auth";
import {
  articleAuthor,
  findPublishedPostBySlug,
  loadArticleView,
  renderArticleHtml,
  type PublishedPost,
} from "@/server/article-view";
import { activeCategoryLabel } from "@/server/taxonomy-pages";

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
  const post = await findPublishedPostBySlug(slug);

  if (!post) {
    // The status is a real 404 now (see the route below) — notFound() in
    // the page does the work. This branch only supplies the title and
    // keeps the noindex, which costs nothing and is the belt to that
    // braces: a crawler that somehow reaches this body is told twice.
    return { title: "Article not found", robots: { index: false, follow: false } };
  }

  const displayTitle = truncateForMetadata(post.title);
  // A subtitle is optional, and an article without one had no meta
  // description at all — leaving Google to compose one from whatever text it
  // finds first. The excerpt is already computed and stored at publish, so
  // there is a real first paragraph to use instead of nothing. Whichever it
  // picks is trimmed to what a result actually renders (src/lib/seo.ts).
  const description = metaDescriptionFrom(post.subtitle, post.excerpt);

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
      // The article's keywords as og `article:tag` — what social platforms
      // and aggregators read. Deliberately NOT `<meta name="keywords">`:
      // Google has ignored that since 2009 and Bing treats stuffing it as a
      // spam signal, so emitting it would be pure downside.
      tags: post.keywords.length > 0 ? post.keywords : undefined,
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
  keywords: string[];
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
    // schema.org's own property for what a piece is about — the placement
    // search engines actually read for topic understanding. Filled
    // automatically at publish when the writer left Keywords empty.
    keywords: post.keywords.length > 0 ? post.keywords : undefined,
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

// The route's ONLY job is to answer "does this article exist" before a
// single byte is flushed — that is what lets notFound() set a real 404
// status. This used to be a route-level loading.tsx, which wraps the whole
// page in a Suspense boundary: the shell (and with it the 200) was already
// on the wire by the time the page ran, so a missing article answered 200
// with a not-found body. A soft 404. Google treats those as a quality
// problem, and the old mitigation was to noindex them, which fixes the
// indexing symptom and not the status.
//
// The skeleton is not lost: it moves INSIDE the page, so it still streams
// while the slow half (session, comments, related, crawler verification)
// resolves. The one await that now precedes the response is a single
// indexed lookup by slug.
export default async function ArticleRoute({ params }: PageProps<"/article/[slug]">) {
  const { slug } = await params;
  const post = await findPublishedPostBySlug(slug);

  if (!post) {
    notFound();
  }

  return (
    <Suspense fallback={<MobileArticleSkeleton />}>
      <ArticleView post={post} />
    </Suspense>
  );
}

async function ArticleView({ post }: { post: PublishedPost }) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });

  // Everything a reader sees is assembled in one place, shared with
  // GET /api/v1/articles/[slugOrId]. Two readers of the same article would
  // otherwise drift, with the web right and the app subtly wrong.
  const view = await loadArticleView({ post, session, requestHeaders });

  // The trail Google draws under a result instead of the raw URL. The
  // middle rung is the article's category hub, which now exists as a real
  // page — it is left out entirely when the category is missing or has been
  // deactivated, because a rung that 404s makes Google drop the whole
  // breadcrumb rather than just that step.
  const categoryLabel = await activeCategoryLabel(post.primaryCategory);
  const breadcrumbJsonLd = jsonLdScript({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Bookween", item: PUBLIC_SITE_URL },
      ...(categoryLabel && post.primaryCategory
        ? [
            {
              "@type": "ListItem",
              position: 2,
              name: categoryLabel,
              item: `${PUBLIC_SITE_URL}/category/${encodeURIComponent(post.primaryCategory)}`,
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: categoryLabel ? 3 : 2,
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

  const html = renderArticleHtml(view.content);

  // Only the declared fields — the raw `post` row also carries `content`,
  // and anything that reaches a client component is serialized wholesale
  // into the page payload, which for a locked viewer would hand over the
  // very document the teaser is protecting.
  const author = articleAuthor(post);
  const clientPost = {
    id: post.id,
    title: post.title,
    subtitle: post.subtitle,
    coverImageUrl: post.coverImageUrl,
    coverImageCredit: post.coverImageCredit,
    coverImageAlt: post.coverImageAlt,
    authorId: author.id,
    authorName: author.name,
    authorImage: author.image,
    // 05.01 (235:12) draws the presence dot on the byline avatar:
    // whether the writer is around right now is part of deciding
    // whether to follow or message them from the article.
    authorIsOnline: author.isOnline,
    authorCode: author.code,
    authorBadgeSlug: author.badgeSlug,
    viewCount: post.viewCount,
  };

  return (
    <div
      className="mobile-page-no-nav-offset min-h-screen bg-canvas"
      lang={view.langTag}
      dir={view.langDir}
    >
      {jsonLd}
      {/* A teaser view isn't a read — no view ping, so a paywalled glance
          never counts toward the author's qualified views/earnings (and a
          crawler's unlocked fetch isn't a read either). */}
      {view.viewer.shouldTrackView && <ViewTracker postId={post.id} />}
      {view.viewer.shouldTrackReadProgress && <ReadProgressTracker postId={post.id} />}
      <div className="hidden md:block">
        <Navbar />
      </div>
      <ArticleReading
        post={clientPost}
        html={html}
        isMembersOnly={post.visibility === "members"}
        membersBadge={view.membersBadge}
        paywall={
          view.paywall ? (
            <MembershipPaywall
              writerName={view.paywall.writerName}
              writerHref={view.paywall.writerHref}
              writerCode={view.paywall.writerCode}
              priceUsdCents={view.paywall.priceUsdCents}
              checkoutAvailable={view.paywall.checkoutAvailable}
              returnPath={view.paywall.returnPath}
            />
          ) : null
        }
        publishedDate={view.publishedDate}
        readMinutes={view.readMinutes}
        initiallyFollowing={view.viewer.isFollowingAuthor}
        initiallyBookmarked={view.viewer.isBookmarked}
        shareUrl={view.shareUrl}
        ownerMenu={view.viewer.isAuthor ? <ArticleOwnerMenu postId={post.id} articleTitle={post.title} /> : null}
        engagement={
          <EngagementBar
            postId={post.id}
            initialLikeCount={post.likeCount}
            initialReaction={view.viewer.reaction}
            initiallyBookmarked={view.viewer.isBookmarked}
            commentCount={view.comments.totalCount}
            shareUrl={view.shareUrl}
            shareTitle={post.title}
          />
        }
        comments={
          <CommentSection
            articleId={post.id}
            initialComments={view.comments.comments}
            initialTotalCount={view.comments.totalCount}
            initialThreadCount={view.comments.threadCount}
            currentUser={view.currentUser}
          />
        }
        suggestedPosts={view.suggestedPosts}
      />
    </div>
  );
}
