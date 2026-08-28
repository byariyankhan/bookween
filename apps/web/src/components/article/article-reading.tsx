import Link from "next/link";
import type { ReactNode } from "react";
import { articleCoverAlt } from "@/lib/media-keys";
import { colorForId } from "@/lib/feed-format";
import type { PostPreview } from "@/lib/types";
import { ArrowLeftIcon, EyeIcon } from "@/components/ui/icons";
import { FollowButton } from "@/components/relationships/follow-button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WriterBadge } from "@/components/verification/writer-badge";
import { MembersOnlyBadge } from "./members-only-badge";
import { ArticleActions } from "./article-actions";
import { RelatedArticles } from "./related-articles";

// 05.01 Article Reading — ONE component for both breakpoints.
//
// This replaced a mobile tree (md:hidden) and a separate desktop tree
// rendered inline in the route, which meant every reader downloaded both,
// every fix had to be made twice, and — the real bug — `id="comments"`
// existed FOUR times in one document (each tree wrapped CommentSection,
// whose own root already carries that id), so the engagement bar's
// #comments link scrolled a desktop reader to the hidden mobile copy.
//
// The related section is one instance in the grid's second column: below
// 1180px the grid collapses to a single column and it falls under the
// article as a list, above it the same element is the sticky rail.
export function ArticleReading({
  post,
  html,
  isMembersOnly,
  membersBadge = null,
  paywall = null,
  publishedDate,
  readMinutes,
  initiallyFollowing,
  initiallyBookmarked,
  shareUrl,
  ownerMenu = null,
  engagement,
  comments,
  suggestedPosts,
}: {
  post: {
    id: string;
    title: string;
    subtitle: string | null;
    coverImageUrl: string | null;
    coverImageCredit: string | null;
    // The writer's own description of the picture (06.08). Falls back
    // to the title-derived string only for articles written before
    // there was a field to type one into — that fallback is a
    // filename, not a description, and it reads the headline twice.
    coverImageAlt: string | null;
    authorId: string;
    authorName: string;
    authorImage: string | null;
    authorCode: string | null;
    authorBadgeSlug?: string | null;
    authorIsOnline: boolean;
    viewCount: number;
  };
  html: string;
  // Whether the post is member-only at all — drives the JSON-LD's
  // paywalled-content selector. Distinct from `paywall`, which is what
  // makes THIS viewer a locked one.
  isMembersOnly: boolean;
  membersBadge?: "locked" | "member" | null;
  // Rendered under the body when the reader may not finish the article.
  // Non-null is what makes this a locked view, so the fade and the card
  // cannot get out of step with each other.
  paywall?: ReactNode;
  publishedDate: string | null;
  readMinutes: number;
  initiallyFollowing: boolean;
  initiallyBookmarked: boolean;
  shareUrl: string;
  // The author's Edit/Change cover/Delete menu — rendered only when the
  // page passes it (i.e. the viewer IS the author).
  ownerMenu?: ReactNode;
  engagement: ReactNode;
  comments: ReactNode;
  suggestedPosts: PostPreview[];
}) {
  return (
    <main
      // 752 + 40 + 360, plus the 48 of its own padding — so the reading
      // column and the rail sit centred the way 519:26 draws them, instead
      // of leaving slack on the right of a wider cap.
      className="pb-10 md:mx-auto md:max-w-[1200px] md:px-6 md:py-12"
    >
      {/* Phones have no navbar on this route (the page hides it below md),
          so the article carries its own chrome. */}
      <header className="sticky top-0 z-[100] flex h-14 items-center justify-between border-b border-border bg-chrome px-4 md:hidden">
        <Link
          href="/"
          aria-label="Back to articles"
          className="tap-target flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </Link>
        <div className="flex items-center gap-3">
          <ArticleActions
            postId={post.id}
            initiallyBookmarked={initiallyBookmarked}
            shareUrl={shareUrl}
            shareTitle={post.title}
          />
          {ownerMenu}
        </div>
      </header>

      {/* pb clears the fixed mobile comment composer for whatever ends up
          last on the page — the related rail, or the comments when a post has
          no related articles. It used to be reserved inside the comment
          section, which put it in the MIDDLE of the page. */}
      <div className="grid items-start gap-8 pb-20 min-[1180px]:grid-cols-[minmax(0,var(--size-article-content))_var(--size-related-sidebar)] min-[1180px]:gap-10 md:pb-0">
        <div className="mx-auto w-full min-w-0 md:max-w-[var(--size-article-content)] min-[1180px]:mx-0">
          <article className="px-4 pb-6 pt-7 md:px-0 md:pb-0 md:pt-0">
            <h1 className="font-serif text-[28px] font-bold leading-[1.25] tracking-[-0.015em] text-text md:text-[42px] md:leading-[1.14]">
              {post.title}
            </h1>
            {/* Subtitle is no longer an editable field, so only posts
                written before it was removed have one. Kept on the wider
                layout, where the mobile frames' spacing isn't the rule. */}
            {post.subtitle && (
              <p className="mt-3 hidden text-xl text-text-muted md:block">{post.subtitle}</p>
            )}

            <div className="mt-6 flex min-w-0 items-center gap-3 border-b border-border pb-6 md:mt-4 md:pb-3 md:pt-3">
              <UserAvatar
                name={post.authorName}
                image={post.authorImage}
                color={colorForId(post.authorId)}
                isOnline={post.authorIsOnline}
                className="size-10 shrink-0 text-sm"
              />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  {post.authorCode ? (
                    <Link
                      href={`/id/${post.authorCode}`}
                      aria-label={`${post.authorName}'s profile`}
                      className="flex min-w-0 items-center gap-1.5 rounded-control text-sm font-semibold text-text focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <span className="truncate">{post.authorName}</span>
                      <WriterBadge slug={post.authorBadgeSlug} />
                    </Link>
                  ) : (
                    <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-text">
                      <span className="truncate">{post.authorName}</span>
                      <WriterBadge slug={post.authorBadgeSlug} />
                    </p>
                  )}
                  <FollowButton
                    userId={post.authorId}
                    initiallyFollowing={initiallyFollowing}
                    variant="compact"
                    className="shrink-0"
                  />
                </div>
                <p className="mt-0.5 text-xs text-text-muted">
                  <EyeIcon className="mr-1 inline-block size-3 align-[-2px]" aria-hidden="true" />
                  {formatCount(post.viewCount)}
                  <span className="px-1">·</span>
                  {publishedDate}
                  {publishedDate && <span className="px-1">·</span>}
                  {readMinutes} min read
                </p>
              </div>
              {/* 975:83: the desktop byline closes with Save + Share, then
                  the author's own menu. A phone has no room on this row and
                  carries the identical pair in its sticky header instead —
                  the same component, and one shared bookmark state, so only
                  one of the two is ever on screen. */}
              <span className="hidden shrink-0 items-center gap-3 md:flex">
                <ArticleActions
                  postId={post.id}
                  initiallyBookmarked={initiallyBookmarked}
                  shareUrl={shareUrl}
                  shareTitle={post.title}
                  gap="roomy"
                />
                {ownerMenu}
              </span>
            </div>

            {post.coverImageUrl && (
              <figure className="mt-4 md:mt-6">
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL */}
                  <img
                    src={post.coverImageUrl}
                    alt={post.coverImageAlt?.trim() || articleCoverAlt(post.title)}
                    className="aspect-[1.78] w-full rounded-card object-cover md:rounded-2xl"
                  />
                  {membersBadge && (
                    <span className="absolute bottom-2 left-2 md:bottom-3 md:left-3">
                      <MembersOnlyBadge variant={membersBadge} />
                    </span>
                  )}
                </div>
                {post.coverImageCredit && (
                  <figcaption className="mt-1.5 text-[11px] text-text-muted md:mt-2 md:text-xs">
                    Image: {post.coverImageCredit}
                  </figcaption>
                )}
              </figure>
            )}

            {/* `paywalled-content` matches the Article JSON-LD's hasPart
                cssSelector for member-only posts (paywalled-content markup). */}
            <div className="relative">
              <div
                data-article-body
                // The space before ${...} is load-bearing. Tailwind scans raw text for
                // candidates, so a class butted straight against an interpolation
                // ends up as `md:text-[20px]${isMembersOnly` and is never emitted —
                // silently, with a green build. The old `md:leading-[1.8]` sat in
                // exactly this position and had the same problem.
                className={`prose-editor font-serif mt-6 text-[18px] leading-[1.75] text-body md:mt-9 md:text-[20px] ${isMembersOnly ? "paywalled-content" : ""}`}
                dangerouslySetInnerHTML={{ __html: html }}
              />
              {/* The fade (Figma 633:301/302) over the last of the teaser, so
                  the text reads as continuing rather than as having ended.
                  pointer-events-none: it sits above the body, and a reader
                  selecting the visible text must not be blocked by it. */}
              {paywall && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-canvas md:h-28"
                />
              )}
            </div>
            {paywall}
          </article>

          <div className="px-4 md:px-0">{engagement}</div>
          {/* No wrapper: CommentSection's own root IS id="comments", and
              wrapping it put that id in the document twice. */}
          {comments}

        </div>

        {/* One instance, both placements. Below 1180px the grid is a single
            column, so this simply falls under the article as the list; above
            it, it is the sticky rail. Rendering a second copy for the rail
            would put the same four cards in the document twice, which is the
            habit this merge exists to end.
            pb clears the fixed mobile comment composer (~56px + safe area)
            so See more / the last card never sit under it. */}
        {suggestedPosts.length > 0 && (
          <aside className="w-full px-4 pt-2 md:px-0 md:pb-12 min-[1180px]:sticky min-[1180px]:top-[104px] min-[1180px]:max-h-[calc(100vh-128px)] min-[1180px]:overflow-y-auto min-[1180px]:pb-0 min-[1180px]:pr-2 min-[1180px]:pt-0">
            <RelatedArticles posts={suggestedPosts} />
          </aside>
        )}
      </div>
    </main>
  );
}

function formatCount(value: number) {
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}K`;
  return String(value);
}
