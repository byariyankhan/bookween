import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DraftsList, type DraftListItem } from "@/components/drafts/drafts-list";
import { MobileSupportHeader } from "@/components/help/mobile-support-header";
import { Navbar } from "@/components/navigation/navbar";
import { formatRelativeTime } from "@/lib/feed-format";
import { excerptFrom } from "@/lib/tiptap-content";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export const metadata: Metadata = {
  title: "My Drafts",
  description: "Your unpublished drafts on Bookween — pick one up where you left off.",
};

export const dynamic = "force-dynamic";

// The real "My Drafts" destination — both profile menus used to point their
// My Drafts row at /write, which mints a brand-new empty editor, so there
// was no way to get back to an existing draft without its URL (founder's
// bug report). Drafts are only ever the caller's own: the query is anchored
// to the session user, and /write/[id] + the draft PUT both re-check
// ownership anyway, so nothing here can reach anyone else's drafts.
export default async function MyDraftsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const rows = await db
    .selectFrom("post")
    .select(["id", "title", "content", "coverImageUrl", "updatedAt"])
    .where("authorId", "=", session.user.id)
    .where("publishedAt", "is", null)
    .orderBy("updatedAt", "desc")
    .execute();

  const drafts: DraftListItem[] = rows.map((row) => ({
    id: row.id,
    title: row.title?.trim() ?? "",
    excerpt: excerptFrom(row.content, 160),
    editedLabel: formatRelativeTime(new Date(row.updatedAt)),
    coverImageUrl: row.coverImageUrl ?? null,
  }));

  return (
    <>
      <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 md:hidden">
        <MobileSupportHeader title="My Drafts" fallbackHref="/" />
        <main className="px-5 pt-6">
          <DraftsList initialDrafts={drafts} />
        </main>
      </div>
      <div className="hidden min-h-screen bg-canvas md:block">
        <Navbar hideSearch />
        <main className="mx-auto max-w-[760px] px-8 py-16">
          <h1 className="text-3xl font-bold text-text">My Drafts</h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-text-muted">
            Unpublished writing, saved automatically as you type. Only you can see this list.
          </p>
          <div className="mt-10">
            <DraftsList initialDrafts={drafts} />
          </div>
        </main>
      </div>
    </>
  );
}
