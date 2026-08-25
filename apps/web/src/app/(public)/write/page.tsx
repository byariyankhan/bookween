import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { uuidv7 } from "uuidv7";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export const dynamic = "force-dynamic";

// No draft row is created here — /write/[id] renders a blank editor for any
// id that doesn't exist yet, and the first autosave is what actually creates
// the row (see /api/articles/[id]/draft). This route mints a fresh id and
// hands off, so a reload of /write always starts a genuinely new draft.
//
// Server-side writer gate (founder's rule: only verified writers can write):
// the client-side Write buttons already gate on isWriter, but a direct URL
// must hit the same wall — an unverified account is sent to the
// verification application instead of the editor.
export default async function NewArticleRoute() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const profile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!profile?.verifiedCategory) {
    redirect("/verify-author");
  }

  redirect(`/write/${uuidv7()}`);
}
