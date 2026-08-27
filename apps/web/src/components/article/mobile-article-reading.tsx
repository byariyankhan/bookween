import Link from "next/link";
import { articleCoverAlt } from "@/lib/media-keys";
import type { ReactNode } from "react";
import { ArrowLeftIcon, EyeIcon } from "@/components/ui/icons";
import { FollowButton } from "@/components/relationships/follow-button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { colorForId } from "@/lib/feed-format";
import { WriterBadge } from "@/components/verification/writer-badge";
import { MembersOnlyBadge } from "./members-only-badge";
import { MobileArticleToolbar } from "./mobile-article-toolbar";

export function MobileArticleReading({
  post,
  html,
  publishedDate,
  readMinutes,
  initiallyFollowing,
  initiallyBookmarked,
  shareUrl,
  footer,
  membersBadge = null,
  paywall = null,
  ownerMenu = null,
}: {
  post: {
    id: string;
    title: string;
    coverImageUrl: string | null;
    coverImageCredit: string | null;
    authorId: string;
    authorName: string;
    authorImage: string | null;
    authorCode: string | null;
    authorBadgeSlug?: string | null;
    viewCount: number;
  };
  html: string;
  // Which member-only chip the cover carries, or null on an ordinary
  // article. "locked" and "member" are the two sides of the same post.
  membersBadge?: "locked" | "member" | null;
  // Rendered under the body when the reader may not finish the article.
  // Non-null is what makes this a locked view, so the fade and the card
  // cannot get out of step with each other.
  paywall?: React.ReactNode;
  publishedDate: string | null;
  readMinutes: number;
  initiallyFollowing: boolean;
  initiallyBookmarked: boolean;
  shareUrl: string;
  footer: ReactNode;
  // The author's Edit/Change cover/Delete menu — rendered only when the
  // page passes it (i.e. the viewer IS the author).
  ownerMenu?: ReactNode;
}) {
  const author = (
    <>
      <UserAvatar
        name={post.authorName}
        image={post.authorImage}
        color={colorForId(post.authorId)}
        className="size-10 shrink-0 text-sm"
      />
      <div className="min-w-0">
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
          <span className="px-1">-</span>
          {publishedDate}
          {publishedDate && <span className="px-1">-</span>}
          {readMinutes} min read
        </p>
      </div>
    </>
  );

  return (
    <main className="min-h-screen bg-canvas pb-10 md:hidden">
      <header className="sticky top-0 z-[100] flex h-14 items-center justify-between border-b border-border bg-chrome px-4">
        <Link
          href="/"
          aria-label="Back to articles"
          className="flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </Link>
        <div className="flex items-center gap-3">
          <MobileArticleToolbar
            postId={post.id}
            initiallyBookmarked={initiallyBookmarked}
            shareUrl={shareUrl}
            shareTitle={post.title}
          />
          {ownerMenu}
        </div>
      </header>

      <article className="px-4 pb-6 pt-7">
        <h1 className="text-[21px] font-bold leading-9 text-text">{post.title}</h1>

        <div className="mt-6 flex min-w-0 items-center gap-3 border-b border-border pb-6">
          {author}
        </div>

        {post.coverImageUrl && (
          <figure className="mt-4">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL */}
              <img
                src={post.coverImageUrl}
                alt={articleCoverAlt(post.title)}
                className="aspect-[1.78] w-full rounded-card object-cover"
              />
              {membersBadge && (
                <span className="absolute bottom-2 left-2">
                  <MembersOnlyBadge variant={membersBadge} />
                </span>
              )}
            </div>
            {post.coverImageCredit && (
              <figcaption className="mt-1.5 text-[11px] text-text-muted">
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
            className={`prose-editor mt-5 text-[16px] leading-7 text-body${membersBadge ? " paywalled-content" : ""}`}
            dangerouslySetInnerHTML={{ __html: html }}
          />
          {/* The fade (Figma 633:301/302) over the last of the teaser, so
              the text reads as continuing rather than as having ended.
              pointer-events-none: it sits above the body, and a reader
              selecting the visible text must not be blocked by it. */}
          {paywall && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-canvas"
            />
          )}
        </div>
        {paywall}
      </article>
      {footer}
    </main>
  );
}

function formatCount(value: number) {
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}K`;
  return String(value);
}
