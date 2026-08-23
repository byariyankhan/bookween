import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ArticleEditor, type InitialArticleState } from "@/components/write/article-editor";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { emptyTiptapDoc } from "@/lib/tiptap-content";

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

  const initial: InitialArticleState = post
    ? {
        title: post.title,
        subtitle: post.subtitle ?? "",
        content: post.content ?? emptyTiptapDoc(),
        categoryTags: post.categoryTags,
        keywords: post.keywords,
        language: post.language,
        coverImageUrl: post.coverImageUrl,
        coverImageCredit: post.coverImageCredit,
      }
    : {
        title: "",
        subtitle: "",
        content: emptyTiptapDoc(),
        categoryTags: [],
        keywords: [],
        language: null,
        coverImageUrl: null,
        coverImageCredit: null,
      };

  return <ArticleEditor postId={id} initial={initial} />;
}
