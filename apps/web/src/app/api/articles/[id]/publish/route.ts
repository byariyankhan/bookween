import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { MAX_TITLE_LENGTH, MIN_TITLE_LENGTH } from "@/lib/article-title";
import { slugify } from "@/lib/slugify";
import { excerptFrom } from "@/lib/tiptap-content";

// Appends -2, -3, ... until a free slug is found. Sequential, not random —
// publishing volume is low enough that a handful of extra SELECTs per
// collision is cheaper than the complexity of a smarter scheme.
async function uniqueSlug(base: string, postId: string): Promise<string> {
  let candidate = base || "untitled";
  let suffix = 1;

  while (true) {
    const existing = await db
      .selectFrom("post")
      .select(["id"])
      .where("slug", "=", candidate)
      .executeTakeFirst();

    if (!existing || existing.id === postId) {
      return candidate;
    }

    suffix += 1;
    candidate = `${base || "untitled"}-${suffix}`;
  }
}

export async function POST(request: Request, { params }: RouteContext<"/api/articles/[id]/publish">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await params;
  const post = await db
    .selectFrom("post")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();

  if (!post || post.authorId !== session.user.id) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  }

  // The Reader→Writer role rule, enforced where it actually matters:
  // publishing requires a staff-approved verification (`verifiedCategory`
  // set by the admin decide endpoint). Re-read fresh from the DB on every
  // publish — never from anything client-supplied — so there is no way to
  // publish as an unverified account regardless of what the UI shows.
  // Re-publishing an already-published article stays allowed even if the
  // author's status ever changes later; this gates new publications.
  if (!post.publishedAt) {
    const profile = await db
      .selectFrom("profile")
      .select("verifiedCategory")
      .where("userId", "=", session.user.id)
      .executeTakeFirst();
    if (!profile?.verifiedCategory) {
      return NextResponse.json(
        { error: "Only verified writers can publish. Apply for verification from your profile." },
        { status: 403 },
      );
    }
  }

  const titleLength = post.title.trim().length;
  if (!titleLength) {
    return NextResponse.json({ error: "Add a title before publishing" }, { status: 400 });
  }

  if (titleLength < MIN_TITLE_LENGTH || titleLength > MAX_TITLE_LENGTH) {
    return NextResponse.json(
      {
        error: `Title must be between ${MIN_TITLE_LENGTH} and ${MAX_TITLE_LENGTH} characters (currently ${titleLength})`,
      },
      { status: 400 },
    );
  }

  if (post.categoryTags.length === 0) {
    return NextResponse.json({ error: "Choose a category before publishing" }, { status: 400 });
  }

  if (!post.language) {
    return NextResponse.json({ error: "Choose a language before publishing" }, { status: 400 });
  }

  const slug = post.publishedAt ? post.slug : await uniqueSlug(slugify(post.title), post.id);

  await db
    .updateTable("post")
    .set({
      slug,
      excerpt: excerptFrom(post.content),
      publishedAt: post.publishedAt ?? new Date(),
      updatedAt: new Date(),
    })
    .where("id", "=", id)
    .execute();

  return NextResponse.json({ slug });
}
