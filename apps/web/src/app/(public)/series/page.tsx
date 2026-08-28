import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ScreenShell } from "@/components/ui/screen-shell";
import {
  SCREEN_CARD,
  SCREEN_PRIMARY,
  SCREEN_ROW,
  SCREEN_ROW_LABEL,
  SCREEN_ROW_VALUE,
} from "@/components/ui/screen-styles";
import { formatShortDate } from "@/lib/feed-format";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getSeriesLibraryForUser } from "@/server/series";

export const metadata: Metadata = {
  title: "Series",
  description: "Your article series on Bookween.",
};

export const dynamic = "force-dynamic";

// 06.14 Series Library — the writer's own shelf. Verified-writer gated
// like every other Write surface: a reader reaching this URL directly
// goes to the verification application, not to a page that can only ever
// be empty for them.
export default async function SeriesLibraryPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const profile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!profile?.verifiedCategory) {
    redirect("/verify-author");
  }

  const series = await getSeriesLibraryForUser(session.user.id);

  return (
    <ScreenShell
      title="Series"
      subtitle="Organize related articles into reading collections."
      fallbackHref="/"
      desktop="page"
    >
      {series.length === 0 ? (
        <div className={SCREEN_CARD}>
          <p className="text-base font-bold text-text">No series yet</p>
          <p className="text-xs leading-5 text-text-muted">
            A series is a reading order — a collection of your own articles readers can follow
            from the first piece to the last.
          </p>
        </div>
      ) : (
        // 950:128 draws the shelf two across at 490 with a 20px gutter.
        <div className="flex flex-col gap-3.5 md:grid md:grid-cols-2 md:gap-5">
          {series.map((item) => (
            <div key={item.id} className={`${SCREEN_CARD} md:min-h-[230px] md:gap-3 md:p-5`}>
              <p className="text-base font-bold leading-tight text-text md:text-lg">{item.title}</p>
              <p className="text-xs text-text-muted md:text-[13px]">
                {item.articleCount} {item.articleCount === 1 ? "article" : "articles"}
                <span className="px-1">·</span>
                {item.visibility === "public" ? "Public" : "Private"}
              </p>
              {item.description && (
                <p className="hidden text-[13px] leading-5 text-text-secondary md:line-clamp-3 md:block">
                  {item.description}
                </p>
              )}
              <div className={`${SCREEN_ROW} md:mt-auto`}>
                <span className={SCREEN_ROW_LABEL}>Last updated</span>
                <span className={SCREEN_ROW_VALUE}>{formatShortDate(item.updatedAt)}</span>
              </div>
              <Link
                href={`/series/${item.id}/manage`}
                className={`${SCREEN_ROW} rounded transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-accent`}
              >
                <span className={SCREEN_ROW_LABEL}>Open series</span>
                <span className="text-xs text-accent">&rsaquo;</span>
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* 280x46 in the frame, not the phone's full-width action. */}
      <Link href="/series/new" className={`${SCREEN_PRIMARY} md:h-[46px] md:w-[280px]`}>
        Create new series
      </Link>
    </ScreenShell>
  );
}
