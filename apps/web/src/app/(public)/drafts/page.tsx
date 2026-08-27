import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DraftsList, type DraftListItem } from "@/components/drafts/drafts-list";
import { MobilePageHeader } from "@/components/layout/mobile-page-header";
import { formatRelativeTime } from "@/lib/feed-format";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export const metadata: Metadata = {
  title: "My Drafts",
  description: "Your unpublished drafts on Bookween — pick one up where you left off.",
};

export const dynamic = "force-dynamic";

// 06.01 My Drafts (654:2) — the real "My Drafts" destination. Both profile
// menus used to point their My Drafts row at /write, which mints a
// brand-new empty editor, so there was no way to get back to an existing
// draft without its URL (founder's bug report).
//
// Drafts are only ever the caller's own: the query is anchored to the
// session user, and /write/[id] + the draft PUT both re-check ownership
// anyway, so nothing here can reach anyone else's drafts.
//
// One tree, both widths — the frame's column, centred at md. The page
// used to render its whole chrome twice.
export default async function MyDraftsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const rows = await db
    .selectFrom("post")
    .select(["id", "title", "updatedAt"])
    .where("authorId", "=", session.user.id)
    .where("publishedAt", "is", null)
    .orderBy("updatedAt", "desc")
    .execute();

  const drafts: DraftListItem[] = rows.map((row) => ({
    id: row.id,
    title: row.title?.trim() ?? "",
    editedLabel: formatRelativeTime(new Date(row.updatedAt)),
  }));

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10">
      <MobilePageHeader title="My Drafts" fallbackHref="/" />
      <main className="mx-auto w-full max-w-[560px] px-5 pt-5">
        <DraftsList initialDrafts={drafts} />
      </main>
    </div>
  );
}
