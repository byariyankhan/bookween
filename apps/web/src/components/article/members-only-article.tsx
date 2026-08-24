"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/navigation/navbar";
import { ArrowLeftIcon, CrownIcon } from "@/components/ui/icons";
import { colorForId } from "@/lib/feed-format";
import { UserAvatar } from "@/components/ui/user-avatar";

// The locked view of a members-only article. The page only ever renders
// this for non-authors — the article's content is withheld server-side
// (never serialized to the client), so this screen is presentation over a
// real gate, not a curtain over data that's secretly present. Joining
// isn't possible yet (no payment system), and the button says so honestly.
export function MembersOnlyArticle({
  title,
  coverImageUrl,
  authorName,
  authorImage,
  authorId,
  authorCode,
  priceBdt,
}: {
  title: string;
  coverImageUrl: string | null;
  authorName: string;
  authorImage: string | null;
  authorId: string;
  authorCode: string | null;
  priceBdt: number | null;
}) {
  const router = useRouter();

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

      <main className="mx-auto max-w-[680px] px-5 pb-20 pt-8 md:pt-28">
        {coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- external R2 URL
          <img src={coverImageUrl} alt="" className="aspect-video w-full rounded-card object-cover" />
        )}

        <h1 className="mt-6 text-[26px] font-bold leading-tight text-text sm:text-[32px]">{title}</h1>

        <div className="mt-5 flex items-center gap-3">
          {authorCode ? (
            <Link
              href={`/id/${authorCode}`}
              className="flex items-center gap-3 rounded-control transition-opacity hover:opacity-80"
            >
              <UserAvatar name={authorName} image={authorImage} color={colorForId(authorId)} className="size-10 text-sm" />
              <p className="text-sm font-medium text-text">{authorName}</p>
            </Link>
          ) : (
            <div className="flex items-center gap-3">
              <UserAvatar name={authorName} image={authorImage} color={colorForId(authorId)} className="size-10 text-sm" />
              <p className="text-sm font-medium text-text">{authorName}</p>
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-col items-center gap-4 rounded-card border border-border bg-[#161B22] px-6 py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-accent/10 text-accent">
            <CrownIcon className="size-7" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-bold text-text">This story is for members</h2>
          <p className="max-w-[380px] text-sm leading-5 text-text-muted">
            {authorName} shares this story with members only
            {priceBdt !== null ? ` — membership is ৳${priceBdt}/mo` : ""}.
          </p>
          <button
            type="button"
            onClick={() => window.alert("Memberships aren't available yet.")}
            title="Memberships aren't available yet"
            className="btn-primary mt-1 h-11 rounded-pill px-6 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
          >
            {priceBdt !== null ? `Join ৳${priceBdt}/mo` : "Become a Member"}
          </button>
          {authorCode && (
            <Link href={`/id/${authorCode}`} className="text-xs font-medium text-accent hover:text-accent-hover">
              View {authorName}&apos;s profile
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
