import { NextResponse } from "next/server";
import { db } from "@/server/db/client";
import { auth } from "@/server/auth";
import { getBookmarkedPosts } from "@/server/post-preview";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// The reader's own saved articles, and the folders they file them in.
//
// Added FOR native clients, and for the same reason as the profile: /bookmarks
// is a server component reading Postgres directly, so the app's account menu
// had a Saved Articles row leading to a browser rather than a screen. The
// shape is what that page RENDERS — the same post cards every other surface
// draws, plus each card's folder membership, plus the folder list with the
// "All" tab the page prepends.
//
// Bookmarks are private (a standing decision — reading activity is public,
// bookmarks are not), so this is the reader's own list and never anyone
// else's: there is no id in the path to ask for someone else's.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json(
      { error: "Not authenticated", code: "NOT_AUTHENTICATED" },
      { status: 401 },
    );
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session.user.id);
  if (limited) return limited;

  const [posts, folders, items] = await Promise.all([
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

  // Real folder membership per bookmark, exactly as the page assembles it —
  // it was a hardcoded empty list once, which made the folder tabs filter
  // over nothing.
  const folderIdsByPost = new Map<string, string[]>();
  for (const row of items) {
    const list = folderIdsByPost.get(row.postId) ?? [];
    list.push(row.folderId);
    folderIdsByPost.set(row.postId, list);
  }

  return NextResponse.json({
    // "All" is a tab, not a row in the table — the page prepends it and so
    // does this, so a client does not have to know that.
    folders: [
      { id: "all", name: "All", isSystem: true },
      ...folders.map((folder) => ({ id: folder.id, name: folder.name, isSystem: false })),
    ],
    posts: posts.map((post) => ({ ...post, folderIds: folderIdsByPost.get(post.id) ?? [] })),
  });
}
