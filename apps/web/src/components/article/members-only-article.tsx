"use client";

import Link from "next/link";
import { articleCoverAlt } from "@/lib/media-keys";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/navigation/navbar";
import { MembersOnlyBadge } from "./members-only-badge";
import { ArrowLeftIcon, DotsHorizontalIcon, LockIcon } from "@/components/ui/icons";
import { WriterBadge } from "@/components/verification/writer-badge";
import { formatUsdCents } from "@/lib/currency";
import { colorForId } from "@/lib/feed-format";
import { UserAvatar } from "@/components/ui/user-avatar";

// The locked view of a members-only article, from the Figma
// "membership-post-locked mobile" frame (454:5): author header, cover with
// the Members Only badge and a lock scrim, title, a real teaser of the
// opening (server-truncated — the rest of the document is never serialized
// to the client, so this is presentation over a real gate), and the
// Premium Exclusive join banner. Shown when a members-only post is opened
// from the writer's profile; the feed path instead gets the reading page
// with the 5-second paywall popup. Joining isn't possible yet (no payment
// system) and the button says so honestly.
export function MembersOnlyArticle({
  title,
  coverImageUrl,
  authorName,
  authorImage,
  authorId,
  authorCode,
  authorBadgeSlug,
  priceUsdCents,
  category,
  publishedDate,
  teaserHtml,
}: {
  title: string;
  coverImageUrl: string | null;
  authorName: string;
  authorImage: string | null;
  authorId: string;
  authorCode: string | null;
  authorBadgeSlug?: string | null;
  priceUsdCents: number | null;
  category: string | null;
  publishedDate: string | null;
  teaserHtml: string;
}) {
  const router = useRouter();

  const authorBlock = (
    <div className="flex items-center gap-2.5">
      <UserAvatar
        name={authorName}
        image={authorImage}
        color={colorForId(authorId)}
        className="size-8 text-xs"
      />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-text">
          <span className="truncate">{authorName}</span>
          <WriterBadge slug={authorBadgeSlug} />
        </p>
        <p className="truncate text-[11px] text-text-muted">
          {category ? `Published in ${category}` : "Published"}
          {publishedDate ? ` · ${publishedDate}` : ""}
        </p>
      </div>
      <DotsHorizontalIcon className="size-5 shrink-0 text-text-muted" aria-hidden="true" />
    </div>
  );

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas">
      <div className="hidden md:block">
        <Navbar />
      </div>

      <header className="flex h-14 items-center border-b border-border bg-chrome px-5 md:hidden">
        <button
          type="button"
          aria-label="Go back"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
          className="-ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <p className="ml-3 min-w-0 flex-1 truncate text-sm font-semibold text-text">{authorName}</p>
      </header>

      <main className="mx-auto flex max-w-[680px] flex-col gap-4 px-4 pb-20 pt-4 md:pt-28">
        {authorCode ? (
          <Link
            href={`/id/${authorCode}`}
            aria-label={`${authorName}'s profile`}
            className="rounded-control transition-opacity hover:opacity-80"
          >
            {authorBlock}
          </Link>
        ) : (
          authorBlock
        )}

        <div className="relative h-[200px] w-full overflow-hidden rounded-[14px] md:h-[280px]">
          {coverImageUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- external R2 URL */}
              <img src={coverImageUrl} alt={articleCoverAlt(title)} className="absolute inset-0 size-full object-cover" />
              <div className="absolute inset-0 bg-canvas/40" />
            </>
          ) : (
            <div className="absolute inset-0 bg-surface" />
          )}
          <span className="absolute left-3 top-3">
            <MembersOnlyBadge variant="cover" />
          </span>
          <span className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-accent bg-[#131c33]/80 text-accent backdrop-blur-[4px]">
            <LockIcon className="size-6" aria-hidden="true" />
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-[22px] font-bold leading-[1.25] text-text md:text-[28px]">{title}</h1>
          <div className="relative">
            <div
              className="prose-editor text-sm leading-[1.5] text-text-muted"
              dangerouslySetInnerHTML={{ __html: teaserHtml }}
            />
            {/* Fade over the end of the teaser — the design's fade-mask.
                Purely visual: nothing past the teaser exists in this page's
                HTML to begin with. */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent to-canvas" />
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-[16px] border border-border bg-[#131c33] p-4">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase text-accent">Premium Exclusive</p>
            <p className="text-[13px] text-text">
              {priceUsdCents !== null
                ? `Unlock Bookween for ${formatUsdCents(priceUsdCents)}/mo`
                : "Membership isn't set up yet"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.alert("Memberships aren't available yet.")}
            title="Memberships aren't available yet"
            className="btn-primary rounded-[8px] px-4 py-2 text-[13px] font-bold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            Join
          </button>
        </div>
      </main>
    </div>
  );
}
