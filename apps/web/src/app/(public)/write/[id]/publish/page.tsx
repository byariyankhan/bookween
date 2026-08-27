import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { PublishFlow, type PublishDraft } from "@/components/write/publish-flow";
import { PUBLIC_SITE_URL } from "@/lib/public-site";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getSeriesOptionsForUser } from "@/server/series";

export const dynamic = "force-dynamic";

// 06.03–06.12 — Publish Settings and everything downstream of it. Same
// gates as the editor itself: signed in, owns the draft, verified writer.
// A draft that does not exist yet has nothing to publish, so this 404s
// rather than offering settings for a post with no content.
export default async function PublishSettingsRoute({ params }: PageProps<"/write/[id]/publish">) {
  const { id } = await params;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const post = await db
    .selectFrom("post")
    .select([
      "authorId",
      "title",
      "primaryCategory",
      "categoryTags",
      "topicTags",
      "language",
      "seriesId",
      "coverImageUrl",
      "coverImageAlt",
      "visibility",
      "publishedAt",
    ])
    .where("id", "=", id)
    .executeTakeFirst();

  if (!post || post.authorId !== session.user.id) notFound();

  const profile = await db
    .selectFrom("profile")
    .select(["membershipPriceUsdCents", "verifiedCategory"])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  if (!profile?.verifiedCategory) redirect("/verify-author");

  const initial: PublishDraft = {
    title: post.title,
    // A pre-taxonomy draft may carry only the old display label in
    // categoryTags; the settings screen matches on slugs, so an
    // unresolvable label reads as "not chosen" rather than as a category
    // the picker cannot show.
    primaryCategory: post.primaryCategory ?? null,
    topicTags: post.topicTags,
    language: post.language,
    seriesId: post.seriesId,
    coverImageUrl: post.coverImageUrl,
    coverImageAlt: post.coverImageAlt,
    visibility: post.visibility === "members" ? "members" : "public",
    isPublished: post.publishedAt != null,
  };

  return (
    <PublishFlow
      postId={id}
      initial={initial}
      seriesOptions={await getSeriesOptionsForUser(session.user.id)}
      canPublishMembersOnly={profile.membershipPriceUsdCents != null}
      articleUrlBase={PUBLIC_SITE_URL}
    />
  );
}
