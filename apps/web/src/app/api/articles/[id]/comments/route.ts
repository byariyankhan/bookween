import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { colorForId, formatRelativeTime } from "@/lib/feed-format";
import { getInitials } from "@/lib/user-display";
import { isUuidLike } from "@/lib/uuid";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import {
  COMMENTS_PAGE_SIZE,
  getCommentsForPost,
  isCommentSort,
} from "@/server/comments";
import { createNotification } from "@/server/notifications";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// One page of the thread — what "Load more comments" asks for. Comments are
// public, so the session is only consulted for `isLiked` / `isOwn`; the
// page size is capped server-side so the query cannot be asked for the
// whole thread by editing a number in the URL.
export async function GET(request: Request, { params }: RouteContext<"/api/articles/[id]/comments">) {
  const session = await auth.api.getSession({ headers: request.headers });
  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session?.user.id);
  if (limited) return limited;

  const { id: postId } = await params;
  if (!isUuidLike(postId)) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }
  const url = new URL(request.url);
  const sortParam = url.searchParams.get("sort") ?? "recent";
  const sort = isCommentSort(sortParam) ? sortParam : "recent";
  const offset = Math.max(0, Number.parseInt(url.searchParams.get("offset") ?? "0", 10) || 0);
  const limitParam = Number.parseInt(url.searchParams.get("limit") ?? "", 10);
  const limit = Math.min(
    COMMENTS_PAGE_SIZE,
    Number.isInteger(limitParam) && limitParam > 0 ? limitParam : COMMENTS_PAGE_SIZE,
  );

  const page = await getCommentsForPost(postId, session?.user.id ?? null, { sort, offset, limit });
  return NextResponse.json(page);
}

export async function POST(request: Request, { params }: RouteContext<"/api/articles/[id]/comments">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.comment, session.user.id);
  if (limited) return limited;

  const { id: postId } = await params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { body: text, parentId } = body as Record<string, unknown>;
  if (typeof text !== "string" || text.trim() === "") {
    return NextResponse.json({ error: "Comment can't be empty" }, { status: 400 });
  }

  const post = await db
    .selectFrom("post")
    .select(["id", "authorId"])
    .where("id", "=", postId)
    .executeTakeFirst();
  if (!post) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  let resolvedParentId: string | null = null;
  let notifyRecipientId = post.authorId;
  if (typeof parentId === "string") {
    // One level of nesting only — a reply can't itself be replied to, so the
    // parent must be a genuine top-level comment (parentId null) on this post.
    const parent = await db
      .selectFrom("comment")
      .select(["id", "authorId"])
      .where("id", "=", parentId)
      .where("postId", "=", postId)
      .where("parentId", "is", null)
      .executeTakeFirst();
    if (!parent) {
      return NextResponse.json({ error: "Can't reply to that comment" }, { status: 400 });
    }
    resolvedParentId = parentId;
    // A reply notifies whoever wrote the comment being replied to, not
    // necessarily the post author.
    notifyRecipientId = parent.authorId;
  }

  const authorProfile = await db
    .selectFrom("profile")
    .select(["code", "verifiedCategory"])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  const id = uuidv7();
  const createdAt = new Date();

  const trimmedBody = text.trim().slice(0, 3000);

  await db
    .insertInto("comment")
    .values({
      id,
      postId,
      authorId: session.user.id,
      parentId: resolvedParentId,
      body: trimmedBody,
      createdAt,
      updatedAt: createdAt,
    })
    .execute();

  await createNotification({
    recipientId: notifyRecipientId,
    actorId: session.user.id,
    type: "comment",
    postId,
    commentBody: trimmedBody,
  });

  return NextResponse.json({
    id,
    articleId: postId,
    parentId: resolvedParentId,
    body: trimmedBody,
    likeCount: 0,
    isLiked: false,
    createdAt: createdAt.toISOString(),
    timestamp: formatRelativeTime(createdAt),
    isOwn: true,
    user: {
      id: session.user.id,
      name: session.user.name,
      initials: getInitials(session.user.name),
      color: colorForId(session.user.id),
      image: session.user.image,
      profileHref: authorProfile ? `/id/${authorProfile.code}` : null,
      badgeSlug: authorProfile?.verifiedCategory ?? null,
    },
    replies: [],
  });
}
