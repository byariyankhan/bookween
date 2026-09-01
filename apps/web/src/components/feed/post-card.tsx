import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { BookmarkFilledIcon } from "@/components/ui/icons";
import { MembersOnlyBadge } from "@/components/article/members-only-badge";
import { WriterBadge } from "@/components/verification/writer-badge";
import { PostManageMenu } from "./post-manage-menu";
import { COVER_ASPECT_CLASS } from "@/lib/cover-image";
import type { PostPreview } from "@/lib/types";

// Thumbnails use a fixed aspect ratio (16:9, same as YouTube) instead of a
// fixed height — a fixed height let the box's width grow freely with the
// grid column while the height stayed pinned, so the same image was cropped
// far more aggressively (and looked visibly flattened/stretched) on a wide
// screen than on a narrow one. An aspect ratio scales the crop proportionally
// with the column width instead, so it looks the same at every screen size.
// One card, one set of measurements. There used to be a `bookmark` size
// beside `default` that differed by half a step of horizontal padding —
// enough to make two pages look subtly unlike each other and not enough to
// be a design. The founder's rule now: this card is what a post looks like
// everywhere on the site.
// Exported so the loading skeleton is built from the SAME measurements
// rather than a copy of them. A skeleton that is close but not equal is
// worse than none — the card visibly jumps the moment the data lands, and
// that is exactly what happened here: the skeleton's meta block was 30px
// shorter than the real one for months.
// The cover ratio itself lives in lib/cover-image.ts, which the editor's
// upload preview also reads — so what a writer sees while uploading and
// what a reader gets on the card cannot drift apart.
export const CARD_THUMB = COVER_ASPECT_CLASS;
export const CARD_AVATAR = "size-9 text-sm";
// The text keeps its own gutter on a phone because the row around it does
// not have one any more; in the grid at sm the cell's own edges are the
// gutter, so it goes back to none.
export const CARD_META_PADDING = "px-4 pt-3 sm:px-0";
// The title reserves two lines whatever the title is (leading-[22px] x 2).
//
// 16/22 rather than the 14/20 it was: measured against YouTube's own card on
// the same phone, our title's ink was SMALLER than theirs while our meta
// block was two lines to their one, three of its icons accent-green. On a
// site whose product is the writing, the title was losing to its own
// metadata. The founder's call (2026-08-28) after seeing both side by side.
export const CARD_TITLE_HEIGHT = "h-11";
// The grid every real feed uses, so a skeleton grid cannot break at a
// different width than the thing it stands in for.
//
// Four across on a wide screen is the founder's call (2026-08-28), against
// the 03 frames, which draw three. 1536px is not a guess and not Tailwind's
// default for its own sake: measured on the real card, four columns fit
// without clipping from exactly 1536 up (296px cards), and below it the
// stats row runs out of room — 272px at 1440 loses 17px of the date, 232px
// at 1280 loses 57px. If four-up is ever wanted on a smaller screen, the
// stats row has to give something up first.
export const FEED_GRID_COLUMNS = "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";

function formatCount(value: number) {
  if (value >= 1_000_000) {
    return `${Number((value / 1_000_000).toFixed(1))}M`;
  }

  if (value >= 1_000) {
    return `${Number((value / 1_000).toFixed(1))}K`;
  }

  return String(value);
}

function ImagePlaceholderIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-[30px] w-10 text-text-muted/15"
      viewBox="0 0 40 30"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M 0 4 C 0 2 2 0 4 0 L 36 0 C 38 0 40 2 40 4 L 40 26 C 40 28 38 30 36 30 L 4 30 C 2 30 0 28 0 26 L 0 4 Z M 28 10 C 28 7.8 29.8 6 32 6 C 34.2 6 36 7.8 36 10 C 36 12.2 34.2 14 32 14 C 29.8 14 28 12.2 28 10 Z M 4 24 L 12 16 L 18 22 L 26 12 L 36 24 L 4 24 Z" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg aria-hidden="true" className="h-2.5 w-4" viewBox="0 0 16 10" fill="currentColor">
      <path d="M 0 5 C 2.5 0.8 5.5 0 8 0 C 10.5 0 13.5 0.8 16 5 C 13.5 9.2 10.5 10 8 10 C 5.5 10 2.5 9.2 0 5 Z M 8 2.5 C 6.6 2.5 5.5 3.6 5.5 5 C 5.5 6.4 6.6 7.5 8 7.5 C 9.4 7.5 10.5 6.4 10.5 5 C 10.5 3.6 9.4 2.5 8 2.5 Z" />
    </svg>
  );
}

function LikeIcon() {
  return (
    <svg aria-hidden="true" className="size-3" viewBox="0 0 20 20" fill="currentColor">
      <path d="M1 8.25a1.25 1.25 0 112.5 0v7.5a1.25 1.25 0 11-2.5 0v-7.5zM11 3V1.7c0-.268.14-.526.395-.607A2 2 0 0114 3c0 .995-.182 1.948-.514 2.826-.204.54.166 1.174.744 1.174h2.52c1.243 0 2.261 1.01 2.146 2.247a23.864 23.864 0 01-1.341 5.974C17.153 16.323 16.072 17 14.9 17h-3.192a3 3 0 01-1.341-.317l-2.734-1.366A3 3 0 006.292 15H5V8h.963c.685 0 1.258-.483 1.612-1.068a4.011 4.011 0 012.166-1.73c.432-.143.853-.386 1.011-.814.16-.432.248-.9.248-1.388z" />
    </svg>
  );
}

function CommentIcon() {
  return (
    <svg aria-hidden="true" className="size-3" viewBox="0 0 12 12" fill="currentColor">
      <path d="M 1.5 0 L 10.5 0 C 11.3 0 12 0.7 12 1.5 L 12 7 C 12 7.8 11.3 8.5 10.5 8.5 L 5 8.5 L 2 11.5 C 1.6 11.9 1 11.6 1 11 L 1 8.5 C 0.4 8.5 0 7.8 0 7 L 0 1.5 C 0 0.7 0.7 0 1.5 0 Z" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-3"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.4}
    >
      <path d="M 1 2 L 11 2 C 11.6 2 12 2.4 12 3 L 12 11 C 12 11.6 11.6 12 11 12 L 1 12 C 0.4 12 0 11.6 0 11 L 0 3 C 0 2.4 0.4 2 1 2 Z M 3 0 L 3 2 M 9 0 L 9 2 M 0 5 L 12 5" />
    </svg>
  );
}

// One quiet line under the title, the way YouTube's meta line is quiet.
// The icons used to default to accent green, which made the stats row as
// loud as the title it sits under — measured at the same ink height on the
// founder's own screenshot.
function Stat({
  icon,
  value,
  iconColor = "text-text-faint",
}: {
  icon: ReactNode;
  value: string;
  iconColor?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium leading-4 text-text-muted">
      <span className={iconColor}>{icon}</span>
      <span>{value}</span>
    </span>
  );
}

type ArticleCardProps = {
  post: PostPreview;
  showBookmarkAction?: boolean;
  // Off on a profile's own article grid — the author's name/photo are
  // already shown once at the top of that page, so repeating them on every
  // card of theirs is pure redundancy. Still on everywhere else (home,
  // suggestions, bookmarks), where a grid can mix posts from many authors.
  showAuthor?: boolean;
  onBookmarkRemove?: (postId: string) => void;
  // On for a profile's own article grid, viewed by that profile's owner —
  // adds the Edit/Change cover/Delete kebab menu. Never on at the same time
  // as showBookmarkAction (different pages), but both use the same
  // top-right thumbnail corner.
  showManageActions?: boolean;
  // Home-feed only: renders a small dismiss control — "Not interested" —
  // that hides this post from the reader's feed for good (Reach Engine).
  onNotInterested?: (postId: string) => void;
  onDelete?: (postId: string) => void;
  onCoverImageChange?: (postId: string, url: string) => void;
  // On for profile-page grids: a members-only post's link carries
  // ?src=profile so the article route shows the designed locked page
  // (membership-post-locked frame) instead of the read-then-paywall flow
  // the home feed gets. Public posts' links are unchanged either way.
};

export function ArticleCard({
  post,
  showBookmarkAction = false,
  showAuthor = true,
  onBookmarkRemove,
  showManageActions = false,
  onNotInterested,
  onDelete,
  onCoverImageChange,
}: ArticleCardProps) {
  // The chip is a per-viewer decision made on the server (see
  // PostPreview.showMemberLabel), not `visibility === "members"`: a reader
  // who is not a member sees an ordinary card.
  const showMemberLabel = Boolean(post.showMemberLabel);
  const authorHref =
    post.author.profileHref ?? null;
  const thumbnailStyle: CSSProperties = {
    // A cover-less article shows the surface it sits on, not a colour. The
      // old #372328 was a maroon left over from an earlier palette — the one
      // warm thing on an otherwise neutral, green-accented page, and on a feed
      // of un-covered posts it was the loudest colour on screen.
      backgroundColor: post.thumbnailTone ?? "var(--color-surface-hover)",
    ...(post.thumbnailUrl
      ? { backgroundImage: `url(${post.thumbnailUrl})` }
      : undefined),
  };

  return (
    // No card fill (founder's call, 2026-08-28). Three rounds of chasing a
    // card colour that sits well on the ground ended at the obvious answer:
    // a card that IS the ground cannot clash with it. It also buys the
    // title the padding back — on a phone the headline now runs the full
    // measure, which is the right trade on a site whose product is the
    // writing rather than the picture.
    //
    // Not YouTube's full-bleed thumbnail, though, and deliberately: that
    // makes the image the loudest thing on the page, and plenty of posts
    // here have no cover at all — those rows would collapse into floating
    // text with nothing holding them. The thumbnail keeps its radius and a
    // hairline separates rows on a phone; at sm the grid goes multi-column
    // and the columns do the separating themselves.
    // Full-bleed on a phone, the founder's pick out of three rendered
    // options. The ROW bleeds, not just the thumbnail: the link overlay is
    // inset-0 on this element, so bleeding only the image would leave its
    // outermost strip un-tappable. The bleed is done off the viewport
    // (left-1/2 / w-screen / -translate-x-1/2) rather than a negative
    // margin, because the pages that render a feed do not share a gutter —
    // home is px-4, the profile px-5 — and a hardcoded -mx-4 would leave a
    // sliver on one of them. At sm the grid goes multi-column and the row
    // is an ordinary grid cell again.
    //
    // Negative margins, NOT `left-1/2 -translate-x-1/2`: a transform is
    // paint-only, so the first attempt left a 100vw-wide element sitting in
    // the flow inside a px-4 container and the article page gained exactly
    // 32px of horizontal overflow — its body text ran off the right edge.
    // `margin-inline: calc(50% - 50vw)` takes the row out of the flow by
    // the container's own half-gutter, so it lands on the viewport edges
    // whatever the page's padding happens to be.
    <article
      className="article-card group relative w-screen max-w-none [margin-inline:calc(50%_-_50vw)] sm:w-full sm:[margin-inline:0]"
    >
      {/* The canonical URL, not the /p/{id} redirect this used to be.
          Measured, not assumed: before this, NOT ONE page on the site
          linked an article's real URL — the home feed's 24 links, a hub's,
          a profile's, the related rail's and every bookmark all went to
          /p/{id}, which answers 307. That made a crawler fetch two URLs
          for every article (twice the crawl budget per piece, on a site
          whose older writing is already hard to reach) and pointed every
          internal link at a redirect instead of the page it redirects to.
          /p/{id} stays alive for links already shared, and is still the
          fallback for anything with no slug — fixture data, and the
          preview of a draft that has not earned one yet. */}
      <Link
        href={post.slug ? `/article/${encodeURIComponent(post.slug)}` : `/p/${post.id}`}
        aria-label={post.title}
        className="absolute inset-0 z-10 rounded-card focus-visible:ring-2 focus-visible:ring-accent"
      />

      <div
        className={`relative flex w-full items-center justify-center overflow-hidden bg-cover bg-center sm:rounded-card ${CARD_THUMB}`}
        style={thumbnailStyle}
      >
        {!post.thumbnailUrl && <ImagePlaceholderIcon />}
        {showBookmarkAction && (
          <button
            type="button"
            aria-label={`Remove ${post.title} from bookmarks`}
            className="absolute right-3 top-3 z-30 inline-flex size-7 items-center justify-center rounded-control text-accent transition-colors hover:text-error focus-visible:ring-2 focus-visible:ring-accent"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onBookmarkRemove?.(post.id);
            }}
          >
            <BookmarkFilledIcon className="h-[18px] w-3.5" aria-hidden="true" />
          </button>
        )}
        {onNotInterested && (
          <button
            type="button"
            aria-label={`Not interested in ${post.title}`}
            title="Not interested"
            className="tap-target absolute right-3 top-3 z-30 inline-flex size-7 items-center justify-center rounded-full bg-black/55 text-text-muted transition-colors hover:text-error focus-visible:ring-2 focus-visible:ring-accent"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onNotInterested(post.id);
            }}
          >
            <span aria-hidden="true" className="text-sm leading-none">&times;</span>
          </button>
        )}
        {showManageActions && (
          <div className="absolute right-3 top-3 z-30">
            <PostManageMenu
              articleTitle={post.title}
              postId={post.id}
              onDeleted={() => onDelete?.(post.id)}
              onCoverImageChange={(url) => onCoverImageChange?.(post.id, url)}
            />
          </div>
        )}
        {/* The Members Only tag owns the thumbnail's bottom-right corner
            (the founder's placement rule) — the read-time chip yields to
            bottom-left on those posts. */}
        <span
          className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-1 text-[11px] font-medium leading-4 text-text"
        >
          {post.readMinutes} min
        </span>
        {/* Bottom-left, opposite the reading time, per the Figma feed frame
            (634:3). The two chips no longer swap sides: the reading time
            used to move whenever a post was member-only, which meant the
            same card jumped depending on who was looking at it. */}
        {showMemberLabel && (
          <span className="absolute bottom-2 left-2">
            <MembersOnlyBadge variant="feed" />
          </span>
        )}
      </div>

      <div
        className={`pointer-events-none relative z-20 flex items-start gap-2.5 ${CARD_META_PADDING}`}
      >
        {showAuthor &&
          (authorHref === null ? (
            <span className="shrink-0 rounded-full">
              <UserAvatar
                name={post.author.name}
                image={post.author.image}
                initials={post.author.initials}
                color={post.author.color}
                className={CARD_AVATAR}
              />
            </span>
          ) : (
            <Link
              href={authorHref}
              aria-label={`${post.author.name}'s profile`}
              className="pointer-events-auto shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-accent"
            >
              <UserAvatar
                name={post.author.name}
                image={post.author.image}
                initials={post.author.initials}
                color={post.author.color}
                className={CARD_AVATAR}
              />
            </Link>
          ))}

        <div className="min-w-0 flex-1">
          <h2 className="h-11 overflow-hidden text-[16px] font-semibold leading-[22px] text-text transition-colors group-hover:text-accent group-hover:underline [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">
            {post.title}
          </h2>
          {showAuthor &&
            (authorHref === null ? (
              <span className="mt-0.5 inline-flex max-w-full items-center gap-1 text-[13px] font-medium leading-4 text-body">
                <span className="truncate">{post.author.name}</span>
                <WriterBadge slug={post.author.badgeSlug} className="size-3.5" />
              </span>
            ) : (
              <Link
                href={authorHref}
                className="pointer-events-auto mt-0.5 inline-flex max-w-full items-center gap-1 text-[13px] font-medium leading-4 text-body transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="truncate">{post.author.name}</span>
                <WriterBadge slug={post.author.badgeSlug} className="size-3.5" />
              </Link>
            ))}
          <div className="mt-1 flex min-w-0 items-center gap-3 overflow-hidden">
            <Stat icon={<EyeIcon />} value={formatCount(post.stats.views)} />
            <Stat icon={<LikeIcon />} value={formatCount(post.stats.likes)} />
            <Stat icon={<CommentIcon />} value={formatCount(post.stats.comments)} />
            <span className="text-[11px] leading-4 text-text-muted">&middot;</span>
            <Stat icon={<CalendarIcon />} value={post.publishedAt} />
          </div>
        </div>
      </div>
    </article>
  );
}

export const PostCard = ArticleCard;
