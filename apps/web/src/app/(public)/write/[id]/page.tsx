import { notFound } from "next/navigation";
import { ArticleEditor, type InitialArticleState } from "@/components/write/article-editor";
import { db } from "@/server/db/client";
import { emptyTiptapDoc } from "@/lib/tiptap-content";
import { getSeriesOptionsForUser } from "@/server/series";
import { requireWriterPage } from "@/server/writer-gate";

export default async function WriteEditorRoute({
  params,
}: PageProps<"/write/[id]">) {
  const { id } = await params;

  // The editor itself is gated, not just publish (server/writer-gate.ts).
  const { session, profile } = await requireWriterPage();

  const post = await db
    .selectFrom("post")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();

  if (post && post.authorId !== session.user.id) {
    notFound();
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
