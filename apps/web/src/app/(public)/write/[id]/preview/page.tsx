import { generateHTML } from "@tiptap/html";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ArticleReading } from "@/components/article/article-reading";
import { colorForId, estimateReadMinutes } from "@/lib/feed-format";
import { tiptapExtensions } from "@/lib/tiptap-content";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export const dynamic = "force-dynamic";

// 06.09 Article Preview — the writer seeing the article as a reader will.
//
// It renders through the SAME `ArticleReading` the published route uses,
// not a preview-shaped copy of it. A preview built from its own markup is
// a preview of something else: the moment the two drift, the writer is
// approving a page nobody will ever see.
//
// What is deliberately absent is the machinery that belongs to a real
// read: no view tracker, no read-progress ping, no engagement bar, no
// comments. A writer looking at their own draft is not a reader, and none
// of those numbers should move because they looked.
export default async function ArticlePreviewRoute({ params }: PageProps<"/write/[id]/preview">) {
  const { id } = await params;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const post = await db
    .selectFrom("post")
    .innerJoin("user", "user.id", "post.authorId")
    .leftJoin("profile", "profile.userId", "post.authorId")
    .select([
      "post.id",
      "post.authorId",
      "post.title",
      "post.subtitle",
      "post.content",
      "post.coverImageUrl",
      "post.coverImageCredit",
      "post.coverImageAlt",
      "post.visibility",
      "user.name as authorName",
      "user.image as authorImage",
      "profile.code as authorCode",
      "profile.verifiedCategory as authorBadgeSlug",
    ])
    .where("post.id", "=", id)
    .executeTakeFirst();

  if (!post || post.authorId !== session.user.id) notFound();

  const html = generateHTML(post.content as object, tiptapExtensions);

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas">
      {/* Says plainly that this is not the live article — the whole page
          below is otherwise identical to one, which is the point. */}
      <div className="sticky top-0 z-[110] flex items-center justify-between gap-3 border-b border-accent/40 bg-accent/10 px-4 py-2.5">
        <p className="text-xs font-semibold text-accent-soft">
          Preview · not published yet
        </p>
        <Link
          href={`/write/${id}/publish`}
          className="shrink-0 text-xs font-semibold text-accent-soft underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-accent"
        >
          Back to settings
        </Link>
      </div>
      <ArticleReading
        post={{
          id: post.id,
          title: post.title,
          subtitle: post.subtitle,
          coverImageUrl: post.coverImageUrl,
          coverImageCredit: post.coverImageCredit,
          coverImageAlt: post.coverImageAlt,
          authorId: post.authorId,
          authorName: post.authorName,
          authorImage: post.authorImage,
          authorCode: post.authorCode,
          authorBadgeSlug: post.authorBadgeSlug,
          authorIsOnline: false,
          viewCount: 0,
        }}
        html={html}
        isMembersOnly={post.visibility === "members"}
        membersBadge={post.visibility === "members" ? "member" : null}
        publishedDate={null}
        readMinutes={estimateReadMinutes(post.content)}
        initiallyFollowing={false}
        initiallyBookmarked={false}
        shareUrl=""
        engagement={null}
        comments={null}
        suggestedPosts={[]}
      />
    </div>
  );
}

// colorForId is imported for parity with the published route's avatar
// colouring; ArticleReading derives it internally from authorId.
void colorForId;
