import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/navigation/navbar";
import { FriendsMobileHeader } from "@/components/profile/friends-mobile-header";
import { UsersIcon } from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { auth } from "@/server/auth";
import { getFriends } from "@/server/friends";

export const metadata: Metadata = {
  title: "Friends | bookween",
  description: "People you're friends with on bookween.",
};

// Force-dynamic for the same reason as every other real, database-backed
// page in this app (homepage, bookmarks, /id/[code]) — it can't be
// prerendered at build time.
export const dynamic = "force-dynamic";

export default async function FriendsRoute() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const friends = await getFriends(session.user.id);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="hidden md:block">
        <Navbar />
      </div>

      <div className="mobile-page-no-nav-offset md:hidden">
        <FriendsMobileHeader />
      </div>

      <main className="mx-auto max-w-[640px] px-5 pb-16 pt-6 md:pt-28">
        <h1 className="hidden text-2xl font-bold text-text md:block">Friends</h1>

        {friends.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <UsersIcon className="size-10 text-text-muted/50" aria-hidden="true" />
            <p className="text-sm text-text-muted">
              No friends yet. Send a request from someone&apos;s profile to get started.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-border md:mt-6">
            {friends.map((friend) => (
              <li key={friend.id}>
                <Link
                  href={friend.profileHref ?? "#"}
                  className="flex items-center gap-3 py-3 focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <UserAvatar
                    name={friend.name}
                    image={friend.image}
                    isOnline={friend.isOnline}
                    className="size-11 text-sm"
                  />
                  <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-text">
                    {friend.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
