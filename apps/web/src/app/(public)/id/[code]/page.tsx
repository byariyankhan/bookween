import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/navigation/navbar";
import { FollowButton } from "@/components/profile/follow-button";
import { MessageButton } from "@/components/profile/message-button";
import { MobileWriterProfile } from "@/components/profile/mobile-writer-profile";
import { ProfileTabs } from "@/components/profile/profile-tabs";
import { UserAvatar } from "@/components/ui/user-avatar";
import { isOnline } from "@/lib/presence";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getPublishedPostsByAuthor } from "@/server/post-preview";

// `/id/{code}` is the real-profile URL — there's no @handle/username
// concept and never will be one the user picks themselves; `code` is
// auto-generated from their name at signup (see profile-code.ts). Force-
// dynamic for the same reason as the homepage/bookmarks pages: it queries
// the database, so it can't be prerendered at build time.
export const dynamic = "force-dynamic";

function getProfileActivityStatus(lastSeenAt: Date | string | null) {
  if (isOnline(lastSeenAt)) return { text: "Active now", online: true };
  if (!lastSeenAt) return { text: "Last seen a while ago", online: false };

  const date = typeof lastSeenAt === "string" ? new Date(lastSeenAt) : lastSeenAt;
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 60) return { text: `Active ${minutes}m ago`, online: false };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { text: `Last seen ${hours}h ago`, online: false };
  return {
    text: `Last seen ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`,
    online: false,
  };
}

async function getProfile(code: string) {
  const row = await db
    .selectFrom("profile")
    .innerJoin("user", "user.id", "profile.userId")
    .select([
      "user.id",
      "user.name",
      "user.image",
      "user.lastSeenAt",
      "user.createdAt",
      "profile.bio",
      "profile.location",
      "profile.code",
    ])
    .where("profile.code", "=", code)
    .executeTakeFirst();

  return row ?? null;
}

export async function generateMetadata({
  params,
}: PageProps<"/id/[code]">): Promise<Metadata> {
  const { code } = await params;
  const profile = await getProfile(code);

  if (!profile) {
    return { title: "Profile not found" };
  }

  const description = profile.bio || `${profile.name} on bookween`;

  return {
    // Root layout's title.template ("%s - bookween") already appends the
    // site name — appending it again here duplicated it into "... -
    // bookween - bookween" in the actual <title> tag.
    title: profile.name,
    openGraph: {
      title: profile.name,
      description,
      type: "profile",
      // Only a real uploaded photo — no generic placeholder banner exists
      // to fall back to yet.
      images: profile.image ? [{ url: profile.image }] : undefined,
    },
  };
}

export default async function ProfileRoute({ params }: PageProps<"/id/[code]">) {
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

  const activityStatus = getProfileActivityStatus(profile.lastSeenAt);
  const joinedLabel = new Date(profile.createdAt).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-canvas">
      <div className="hidden md:block">
        <Navbar />
      </div>
      <MobileWriterProfile
        userId={profile.id}
        name={profile.name}
        image={profile.image}
        code={profile.code}
        bio={profile.bio}
        location={profile.location}
        activityText={activityStatus.text}
        isOnline={activityStatus.online}
        posts={posts}
        followerCount={followerCount.count}
        followingCount={followingCount.count}
        isFollowing={isFollowing}
        joinedLabel={joinedLabel}
      />
      <main className="mx-auto hidden max-w-[1120px] px-4 pb-20 pt-8 sm:px-8 md:block lg:px-10">
        <header className="flex flex-col gap-6 py-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col items-start gap-6 sm:flex-row">
            <UserAvatar
              name={profile.name}
              image={profile.image}
              isOnline={activityStatus.online}
              indicatorSize="profile"
              className="size-[100px] text-2xl"
            />
            <div className="max-w-[520px]">
              <h1 className="text-[26px] font-bold leading-tight text-text">{profile.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs">
                {profile.location && (
                  <span className="inline-flex items-center gap-1.5 text-text-muted">
                    <svg aria-hidden="true" className="size-[11px]" viewBox="0 0 12 16" fill="currentColor">
                      <path fillRule="evenodd" d="M6 0C2.69 0 0 2.69 0 6c0 4.5 6 10 6 10s6-5.5 6-10c0-3.31-2.69-6-6-6zm0 8c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z" />
                    </svg>
                    <span>{profile.location}</span>
                  </span>
                )}
                <span className={`inline-flex items-center gap-1.5 font-medium ${activityStatus.online ? "text-online" : "text-text-muted"}`}>
                  <span className={`size-1.5 rounded-full ${activityStatus.online ? "bg-online" : "bg-text-muted"}`} />
                  <span>{activityStatus.text}</span>
                </span>
              </div>
              {profile.bio ? (
                <p className="mt-3 text-sm leading-[22px] text-body">{profile.bio}</p>
              ) : (
                <p className="mt-3 text-sm leading-[22px] text-text-muted">No bio yet.</p>
              )}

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

          <div className="flex gap-3">
            <FollowButton userId={profile.id} initiallyFollowing={isFollowing} />
            <MessageButton
              userId={profile.id}
              name={profile.name}
              image={profile.image}
              profileHref={`/id/${profile.code}`}
            />
          </div>
        </header>

        <ProfileTabs
          name={profile.name}
          bio={profile.bio}
          location={profile.location}
          joinedLabel={joinedLabel}
          posts={posts}
          profileUserId={profile.id}
        />
      </main>
    </div>
  );
}
