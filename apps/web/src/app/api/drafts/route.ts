import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// The caller's own unpublished posts, newest edit first.
//
// /drafts is a server component that queries this directly, so no route
// existed. A native drafts list has nowhere else to get it — and without one
// a writer who closes the app loses every draft they have not memorised the
// id of.
//
// Session-gated only, NOT writer-gated, exactly like the page: an account
// whose verification was withdrawn can still see and delete what it wrote.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const rows = await db
    .selectFrom("post")
    .select(["id", "title", "updatedAt"])
    .where("authorId", "=", session.user.id)
    .where("publishedAt", "is", null)
    .orderBy("updatedAt", "desc")
    .execute();

  return NextResponse.json({
    drafts: rows.map((row) => ({
      id: row.id,
      // Empty rather than a placeholder: "Untitled draft" is the LIST's
      // wording for an empty title, and a client that renders it in its own
      // language should not be handed an English string to translate back.
      title: row.title ?? "",
      // The instant. "Edited 2 hours ago" is a sentence a client builds in
      // the reader's own locale, and one baked here could not be rebuilt as
      // the hours passed.
      updatedAt: new Date(row.updatedAt).toISOString(),
    })),
  });
}
