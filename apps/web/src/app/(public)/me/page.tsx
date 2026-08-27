import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// "My own profile", by a URL that can be written down.
//
// Profiles live at /id/{code}, where the code is generated per account, so
// nothing that is not already holding that code can link a writer to their
// own page. Two places had guessed /settings/profile instead — the
// monetization intro's "Set up Memberships" action and, nearly, the
// editor's member-only hint — and that page does not carry the membership
// control at all: it is a card on the profile itself (Figma 453:4). Both
// links looked right and went nowhere useful.
//
// A redirect rather than a second profile page: one profile, one renderer,
// and this stays correct if the code scheme ever changes.
// Nothing to index: signed out it is a redirect to /login, signed in it is
// a redirect to a page that is already indexed under its own URL.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function MyProfileRoute() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const profile = await db
    .selectFrom("profile")
    .select("code")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  // No profile row is not an error state a reader should meet head-on —
  // send them somewhere real rather than to a 404 about themselves.
  redirect(profile?.code ? `/id/${profile.code}` : "/");
}
