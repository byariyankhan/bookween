import { after, NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { MAX_TITLE_LENGTH, MIN_TITLE_LENGTH } from "@/lib/article-title";
import { isLanguageId } from "@/lib/languages";
import { resolveActivePrimary } from "@/server/taxonomy";
import { slugify } from "@/lib/slugify";
import { excerptFrom } from "@/lib/tiptap-content";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { submitToIndexNow } from "@/server/indexnow";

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

  const limited = await enforceRateLimit(request, RATE_LIMITS.publish, session.user.id);
  if (limited) return limited;

  const { id } = await params;
  const post = await db
    .selectFrom("post")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();

  if (!post || post.authorId !== session.user.id) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  }

  // Optional body: { visibility: "public" | "members" }. The old
  // body-less POST (and Ctrl+Enter) stays valid — it publishes public.
  const body = (await request.json().catch(() => ({}))) as { visibility?: unknown };
  const visibility =
    body.visibility === "members" ? ("members" as const) : ("public" as const);
  if (body.visibility !== undefined && body.visibility !== "public" && body.visibility !== "members") {
    return NextResponse.json({ error: "Invalid visibility." }, { status: 400 });
  }

  // The Reader→Writer role rule, enforced where it actually matters:
  // publishing requires a staff-approved verification (`verifiedCategory`
  // set by the admin decide endpoint). Re-read fresh from the DB on every
  // publish — never from anything client-supplied — so there is no way to
  // publish as an unverified account regardless of what the UI shows.
  // Re-publishing an already-published article stays allowed even if the
  // author's status ever changes later; this gates new publications.
  // Members-only additionally requires the author's membership to be ON
  // (checked every publish, including republishes flipping visibility) —
  // otherwise no reader could ever join to unlock it.
  const profile = await db
    .selectFrom("profile")
    .select(["verifiedCategory", "membershipPriceUsdCents", "code"])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!post.publishedAt && !profile?.verifiedCategory) {
    return NextResponse.json(
      { error: "Only verified writers can publish. Apply for verification from your profile." },
      { status: 403 },
    );
  }
  if (visibility === "members" && profile?.membershipPriceUsdCents == null) {
    return NextResponse.json(
      { error: "Turn on membership (set a monthly price on your profile) before publishing members-only." },
      { status: 400 },
    );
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

  // The canonical taxonomy's primary category, validated fresh against the
  // LIVE contentCategory table (a pre-taxonomy draft may only carry the
  // old categoryTags label — derived, not rejected; a category the founder
  // deactivated stops publishing new posts immediately).
  const resolvedPrimary = await resolveActivePrimary(
    post.primaryCategory ?? post.categoryTags[0] ?? null,
  );
  if (!resolvedPrimary) {
    return NextResponse.json({ error: "Choose a category before publishing" }, { status: 400 });
  }

  // Must be a valid lowercase id from the shared 16-language list — the
  // feed's hard language filter compares this against profile.languages,
  // so a label like "English" or a garbage value would silently make the
  // post invisible to language-filtered readers.
  if (!post.language || !isLanguageId(post.language)) {
    return NextResponse.json({ error: "Choose a language before publishing" }, { status: 400 });
  }

  const slug = post.publishedAt ? post.slug : await uniqueSlug(slugify(post.title), post.id);

  await db
    .updateTable("post")
    .set({
      slug,
      excerpt: excerptFrom(post.content),
      primaryCategory: resolvedPrimary.slug,
      categoryTags: [resolvedPrimary.label],
      visibility,
      publishedAt: post.publishedAt ?? new Date(),
      updatedAt: new Date(),
    })
    .where("id", "=", id)
    .execute();

  // Tell the engines that take a push. `after` runs this once the response
  // is already on its way, so a slow or unreachable IndexNow endpoint can
  // never make a writer's publish hang — or fail. The article itself is
  // already committed above; this is a hint, not part of the transaction.
  //
  // The author's profile goes with it: a new article changes that page too,
  // and it is where a crawler finds the rest of their work.
  // Republishing counts: IndexNow is for created, updated AND deleted URLs,
  // and a republish means the article changed. The author's profile only
  // goes with a FIRST publish — that is when the list of their work changes;
  // an edit to an existing article leaves it as it was. Publishing is
  // already rate-limited above, so this cannot be turned into a firehose.
  const isFirstPublish = !post.publishedAt;
  after(async () => {
    const paths = [`/article/${encodeURIComponent(slug)}`];
    if (isFirstPublish && profile?.code) paths.push(`/id/${encodeURIComponent(profile.code)}`);
    await submitToIndexNow(paths);
  });

  return NextResponse.json({ slug });
}
