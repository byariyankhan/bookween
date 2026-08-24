import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BookmarksPage } from "@/components/bookmarks/bookmarks-page";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getBookmarkedPosts } from "@/server/post-preview";

export const metadata: Metadata = {
  title: "Bookmarks | bookween",
  description: "Saved articles and reading folders on bookween.",
};

// Force-dynamic for the same reason as the homepage (src/app/(public)/page.tsx)
// — a database-backed page can't be prerendered at build time.
export const dynamic = "force-dynamic";

export default async function BookmarksRoute() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const [posts, folders, memberships] = await Promise.all([
    getBookmarkedPosts(session.user.id),
    db
      .selectFrom("bookmarkFolder")
      .select(["id", "name"])
      .where("userId", "=", session.user.id)
      .orderBy("createdAt", "asc")
      .execute(),
    db
      .selectFrom("bookmarkFolderItem")
      .select(["postId", "folderId"])
      .where("userId", "=", session.user.id)
      .execute(),
  ]);

  // Real folder membership per bookmark (0035_bookmark_folder_items) —
  // this used to be a hardcoded `folderIds: []`, which made the folder
  // tabs filter over nothing.
  const folderIdsByPost = new Map<string, string[]>();
  for (const row of memberships) {
    const list = folderIdsByPost.get(row.postId) ?? [];
    list.push(row.folderId);
    folderIdsByPost.set(row.postId, list);
  }

  return (
    <BookmarksPage
      initialPosts={posts.map((post) => ({ ...post, folderIds: folderIdsByPost.get(post.id) ?? [] }))}
      initialFolders={[
        { id: "all", name: "All", isSystem: true },
        ...folders.map((folder) => ({ id: folder.id, name: folder.name, isSystem: false })),
      ]}
    />
  );
}
