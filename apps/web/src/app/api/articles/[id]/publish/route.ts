import { after, NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { isLanguageId } from "@/lib/languages";
import { publishIssues } from "@/lib/publish-validation";
import {
  filterActiveTopicsOf,
  getTaxonomyLabelMap,
  resolveActivePrimary,
} from "@/server/taxonomy";
import { slugify } from "@/lib/slugify";
import { excerptFrom, extractZones } from "@/lib/tiptap-content";
import { extractKeywords } from "@/lib/seo";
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

  // The canonical taxonomy's primary category, validated fresh against the
  // LIVE contentCategory table (a pre-taxonomy draft may only carry the
  // old categoryTags label — derived, not rejected; a category the founder
  // deactivated stops publishing new posts immediately). Resolved before
  // the rule set runs so "choose a category" answers the live table, not
  // whatever string the draft happens to carry.
  const resolvedPrimary = await resolveActivePrimary(
    post.primaryCategory ?? post.categoryTags[0] ?? null,
  );

  // Every reason at once (06.12), from the same rules the Publish Settings
  // screen reads — it lists the problems, this refuses on them, and they
  // cannot disagree. `issues` is returned so the screen can render the list
  // even when a writer reaches the endpoint some other way.
  //
  // The language rule is stricter here than a presence check: it must be a
  // valid lowercase id from the shared 16-language list, because the feed's
  // hard language filter compares it against profile.languages and a label
  // like "English" would silently make the post invisible.
  const issues = publishIssues({
    title: post.title,
    primaryCategory: resolvedPrimary?.slug ?? null,
    topicTags: post.topicTags,
    language: post.language && isLanguageId(post.language) ? post.language : null,
    coverImageUrl: post.coverImageUrl,
    coverImageAlt: post.coverImageAlt,
  });
  if (issues.length > 0 || !resolvedPrimary) {
    return NextResponse.json(
      { error: issues[0]?.title ?? "This article cannot be published yet.", issues },
      { status: 400 },
    );
  }

  const topicLabels = post.keywords.length > 0 ? new Map<string, string>() : await getTaxonomyLabelMap();

  const slug = post.publishedAt ? post.slug : await uniqueSlug(slugify(post.title), post.id);

  // SEO keywords, derived from the article itself so a writer never has to
  // think about tags (src/lib/seo.ts explains where they go and why). The
  // writer's own keywords always win — this only fills an empty field, and
  // it re-derives on a republish so an edited article's keywords follow the
  // text rather than describing the draft it used to be.
  const keywords =
    post.keywords.length > 0
      ? post.keywords
      : (() => {
          const zones = extractZones(post.content);
          return extractKeywords({
            title: post.title,
            subtitle: post.subtitle,
            headings: zones.headings,
            lead: zones.lead,
            body: zones.body,
            taxonomyLabels: [
              resolvedPrimary.label,
              ...post.topicTags.map((slug) => topicLabels.get(slug)).filter((label): label is string => Boolean(label)),
            ],
          });
        })();

  await db
    .updateTable("post")
    .set({
      slug,
      keywords,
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
    // The subject hubs change too, and for the same reason the profile
    // does: a new article really is a new entry on those pages, and their
    // whole job is to be the door a reader arrives at before they know
    // which article they want. Only on a first publish — re-editing an
    // article does not change which articles a hub lists.
    //
    // The topics are re-filtered against the live taxonomy rather than
    // taken from the row: a stored tag can be one the founder has since
    // deactivated, whose hub 404s, and submitting a 404 to a search engine
    // is worse than submitting nothing. The query is free here — this runs
    // after the response has already gone.
    if (isFirstPublish) {
      paths.push(`/category/${encodeURIComponent(resolvedPrimary.slug)}`);
      const liveTopics = await filterActiveTopicsOf(resolvedPrimary.slug, post.topicTags);
      for (const topic of liveTopics) {
        paths.push(`/topic/${encodeURIComponent(topic)}`);
      }
    }
    await submitToIndexNow(paths);
  });

  return NextResponse.json({ slug });
}
