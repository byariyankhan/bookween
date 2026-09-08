import { NextResponse } from "next/server";
import { isUuidLike } from "@/lib/uuid";
import {
  articleAuthor,
  findPublishedPost,
  loadArticleView,
  renderArticleHtml,
} from "@/server/article-view";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// One published article, everything the reading screen shows.
//
// Until this existed, the most important screen in the product had no API at
// all: /article/[slug] is a server component, so it emits HTML and nothing a
// native client can parse. An Android or iOS app could like, bookmark, comment
// on and share an article through the 55 endpoints that already worked — and
// could not read one.
//
// It assembles nothing of its own. @/server/article-view is shared with the
// page, so the app and the web cannot answer "what is on the reading screen"
// differently. That was the whole reason to extract it rather than write the
// query twice.
//
// The session is OPTIONAL, exactly as it is on the page: a signed-out reader
// may read a public article. It is consulted only to fill the viewer block —
// bookmarked, followed, reacted — and to decide a member-only lock.
//
// Note the response deliberately carries BOTH a machine timestamp and the web's
// formatted date. `publishedDate` is en-US long form ("September 8, 2026"),
// which a Bengali app cannot show a reader; `publishedAt` is the ISO string it
// formats itself. Returning only the pre-formatted one is the mistake the
// contract found in several existing endpoints, and it is cheaper to not make
// it than to fix it after two apps have shipped.
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/v1/articles/[slugOrId]">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session?.user.id);
  if (limited) return limited;

  const { slugOrId } = await params;

  // A slug is what a reader's URL carries; an id is what a push notification or
  // a deep link carries. The page accepts only the slug — adding an id branch
  // there would make /article/<uuid> start resolving where it 404s today — so
  // the two forms meet here rather than in the shared lookup's only caller.
  const post = await findPublishedPost(
    isUuidLike(slugOrId) ? { id: slugOrId } : { slug: slugOrId },
  );
  if (!post) {
    return NextResponse.json({ error: "Article not found", code: "ARTICLE_NOT_FOUND" }, { status: 404 });
  }

  const view = await loadArticleView({ post, session, requestHeaders: request.headers });

  // The rendered HTML is not sent by default. A native client renders the
  // Tiptap document itself with the article styles the design-token package
  // generates, which is the point of a native app; shipping the HTML too would
  // roughly double the body of the largest response in the product, on the
  // connections this audience actually has. A caller that wants it asks.
  const url = new URL(request.url);
  const wantsHtml = url.searchParams.get("include") === "html";

  return NextResponse.json({
    id: post.id,
    slug: post.slug,
    title: post.title,
    subtitle: post.subtitle,
    // Already the teaser, and only the teaser, for a locked reader.
    content: view.content,
    ...(wantsHtml ? { html: renderArticleHtml(view.content) } : {}),
    // undefined would drop the key entirely; a client parsing a fixed shape
    // would rather see the key with null in it.
    langTag: view.langTag ?? null,
    langDir: view.langDir ?? "ltr",
    coverImageUrl: post.coverImageUrl,
    coverImageAlt: post.coverImageAlt,
    coverImageCredit: post.coverImageCredit,
    publishedAt: post.publishedAt ? new Date(post.publishedAt).toISOString() : null,
    publishedDate: view.publishedDate,
    readMinutes: view.readMinutes,
    viewCount: post.viewCount,
    likeCount: post.likeCount,
    shareUrl: view.shareUrl,
    author: articleAuthor(post),
    isMembersOnly: post.visibility === "members",
    membersBadge: view.membersBadge,
    paywall: view.paywall,
    viewer: view.viewer,
    comments: {
      items: view.comments.comments,
      totalCount: view.comments.totalCount,
      threadCount: view.comments.threadCount,
    },
    currentUser: view.currentUser,
    suggested: view.suggestedPosts,
  });
}
