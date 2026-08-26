"use client";

import { useRouter } from "next/navigation";
import { PostManageMenu } from "@/components/feed/post-manage-menu";

// The author's manage menu ON the article page itself (founder report: the
// Edit/Change cover/Delete kebab existed only on the profile's own cards,
// so reading your own article offered no way to edit it). Same shared
// PostManageMenu — one menu, one behavior — with page-appropriate
// aftermath: a changed cover re-renders this page, a deleted article can't
// be read anymore so you land back home.
export function ArticleOwnerMenu({ postId, articleTitle }: { postId: string; articleTitle?: string }) {
  const router = useRouter();
  return (
    <PostManageMenu
      postId={postId}
      articleTitle={articleTitle}
      onDeleted={() => router.push("/")}
      onCoverImageChange={() => router.refresh()}
    />
  );
}
