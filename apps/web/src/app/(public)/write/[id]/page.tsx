import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ArticleEditor, type InitialArticleState } from "@/components/write/article-editor";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { emptyTiptapDoc } from "@/lib/tiptap-content";
import { getSeriesOptionsForUser } from "@/server/series";

export default async function WriteEditorRoute({
  params,
}: PageProps<"/write/[id]">) {
  const { id } = await params;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const post = await db
    .selectFrom("post")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();

  if (post && post.authorId !== session.user.id) {
    notFound();
  }

  const profile = await db
    .selectFrom("profile")
    .select(["verifiedCategory", "membershipPriceUsdCents"])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  // Founder's rule: only verified writers write. The editor itself is
  // gated, not just publish — a direct /write/{id} URL from an unverified
  // account goes to the verification application, same as every other
  // Write entry point.
  if (!profile?.verifiedCategory) {
    redirect("/verify-author");
  }

  // The writer's existing series for the editor's optional picker (0057).
  const seriesOptions = await getSeriesOptionsForUser(session.user.id);

  const initial: InitialArticleState = post
    ? {
        title: post.title,
        subtitle: post.subtitle ?? "",
        content: post.content ?? emptyTiptapDoc(),
        categoryTags: post.primaryCategory ? [post.primaryCategory] : post.categoryTags,
        topicTags: post.topicTags,
        keywords: post.keywords,
        language: post.language,
        coverImageUrl: post.coverImageUrl,
        coverImageCredit: post.coverImageCredit,
        coverImageAlt: post.coverImageAlt,
        seriesId: post.seriesId,
        visibility: post.visibility,
        isPublished: post.publishedAt != null,
      }
    : {
        title: "",
        subtitle: "",
        content: emptyTiptapDoc(),
        categoryTags: [],
        topicTags: [],
        keywords: [],
        language: null,
        coverImageUrl: null,
        coverImageCredit: null,
        coverImageAlt: null,
        seriesId: null,
        visibility: "public",
        isPublished: false,
      };

  return (
    <ArticleEditor
      postId={id}
      initial={initial}
      seriesOptions={seriesOptions}
      // Member-only is only offerable if the writer's membership is
      // actually open. The publish endpoint re-checks it either way; this
      // is what lets the editor say WHY instead of failing at publish.
      canPublishMembersOnly={profile.membershipPriceUsdCents != null}
    />
  );
}
