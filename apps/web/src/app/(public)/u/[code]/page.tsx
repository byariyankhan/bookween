import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { FeedGrid } from "@/components/feed/feed-grid";
import { Navbar } from "@/components/navigation/navbar";
import { FollowButton } from "@/components/profile/follow-button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { formatLastSeen, isOnline } from "@/lib/presence";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getPublishedPostsByAuthor } from "@/server/post-preview";

// `/u/{code}` is a temporary real-profile URL, not the eventual public handle
// — see the profile-code entry and the homepage-feed entry's `profileHref`
// note in AI_HANDOFF.md for the full reasoning. Force-dynamic for the same
// reason as the homepage/bookmarks pages: it queries the database, so it
// can't be prerendered at build time.
export const dynamic = "force-dynamic";

async function getProfile(code: string) {
  const row = await db
    .selectFrom("profile")
    .innerJoin("user", "user.id", "profile.userId")
    .select([
      "user.id",
      "user.name",
      "user.image",
      "user.lastSeenAt",
      "profile.bio",
      "profile.code",
    ])
    .where("profile.code", "=", code)
    .executeTakeFirst();

  return row ?? null;
}

export async function generateMetadata({
  params,
}: PageProps<"/u/[code]">): Promise<Metadata> {
  const { code } = await params;
  const profile = await getProfile(code);

  if (!profile) {
    return { title: "Profile not found" };
  }

  return { title: `${profile.name} | bookween` };
}

export default async function ProfileRoute({ params }: PageProps<"/u/[code]">) {
  const { code } = await params;
  const profile = await getProfile(code);

  if (!profile) {
    notFound();
  }

  const [posts, session, followerCount, followingCount] = await Promise.all([
    getPublishedPostsByAuthor(profile.id),
    auth.api.getSession({ headers: await headers() }),
    db
      .selectFrom("follow")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("followingId", "=", profile.id)
      .executeTakeFirstOrThrow(),
    db
      .selectFrom("follow")
      .select((eb) => eb.fn.countAll<string>().as("count"))
      .where("followerId", "=", profile.id)
      .executeTakeFirstOrThrow(),
  ]);

  const isFollowing = session
    ? Boolean(
        await db
          .selectFrom("follow")
          .select("followerId")
          .where("followerId", "=", session.user.id)
          .where("followingId", "=", profile.id)
          .executeTakeFirst(),
      )
    : false;

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="mx-auto max-w-[1120px] px-4 pb-20 pt-8 sm:px-8 lg:px-10">
        <header className="flex flex-col gap-6 py-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-6 sm:flex-row">
            <UserAvatar name={profile.name} image={profile.image} className="size-20 text-2xl" />
            <div className="max-w-[520px]">
              <h1 className="text-[28px] font-bold leading-tight text-text">{profile.name}</h1>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-text-muted">
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full ${isOnline(profile.lastSeenAt) ? "bg-online" : "bg-text-faint"}`}
                />
                <span>{formatLastSeen(profile.lastSeenAt)}</span>
              </div>
              {profile.bio && <p className="mt-3 text-sm leading-[22px] text-body">{profile.bio}</p>}

              <dl className="mt-6 flex gap-8">
                <div>
                  <dd className="text-xl font-bold text-text">{posts.length}</dd>
                  <dt className="text-xs text-text-muted">Articles</dt>
                </div>
                <div>
                  <dd className="text-xl font-bold text-text">{followerCount.count}</dd>
                  <dt className="text-xs text-text-muted">Followers</dt>
                </div>
                <div>
                  <dd className="text-xl font-bold text-text">{followingCount.count}</dd>
                  <dt className="text-xs text-text-muted">Following</dt>
                </div>
              </dl>
            </div>
          </div>

          <FollowButton userId={profile.id} initiallyFollowing={isFollowing} />
        </header>

        <div className="mt-6 h-px bg-text-muted/15" />

        <div className="mt-8">
          {posts.length > 0 ? (
            <FeedGrid posts={posts} />
          ) : (
            <p className="py-16 text-center text-sm text-text-muted">
              {profile.name} hasn&apos;t published anything yet.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
