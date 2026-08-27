import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { FriendsPage } from "@/components/relationships/friends-page";
import { Navbar } from "@/components/navigation/navbar";
import { auth } from "@/server/auth";
import { getFriends, getPendingFriendRequests } from "@/server/friends";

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

  const [friends, requests] = await Promise.all([
    getFriends(session.user.id),
    getPendingFriendRequests(session.user.id),
  ]);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="hidden md:block">
        <Navbar />
      </div>
      <FriendsPage initialFriends={friends} initialRequests={requests} />
    </div>
  );
}
