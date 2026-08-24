import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArticleReadingPage } from "@/components/article/article-reading-page";
import { Navbar } from "@/components/navigation/navbar";
import { articleReadingData } from "@/lib/article-reading-data";
import { slugLookupCandidates } from "@/lib/slugify";
import { db } from "@/server/db/client";

export function generateStaticParams() {
  return [{ id: articleReadingData.id }];
}

// Without this, Next caches whatever `findRealSlug` redirected to the first
// time a given real post's `/p/{id}` was visited (a raw Kysely query isn't
// a `fetch()` Next can see, so it doesn't know to treat this as dynamic on
// its own) — a post's slug changing later (e.g. the Bengali-title slugify
// fix) would keep 307-ing to the stale old slug forever. Confirmed this
// really was happening in production: the redirect kept pointing at
// `/article/untitled` after the DB slug had already been corrected.
export const dynamic = "force-dynamic";

// `/p/{id}` is the fixture-era route; `ArticleCard` still links here (see
// post-card.tsx) for both the one demo fixture article and real published
// posts — real posts just get redirected on to their actual `/article/{slug}`
// page instead of being rendered here. Keeps ArticleCard's existing link
// untouched rather than threading a second URL scheme through it. `id` here
// can be either a real post's uuid (what `PostPreview.id` holds for real
// posts — see server/post-preview.ts) or, for any old link, its slug.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function findRealSlug(rawId: string) {
  // UUIDs are plain ASCII (no normalization/decoding ambiguity), but a real
  // slug used as an old-style id can be non-ASCII — see slugLookupCandidates.
  const isUuid = UUID_PATTERN.test(rawId.normalize("NFC"));
  const slugMatches = slugLookupCandidates(rawId);
  // `post.id` is a `uuid` column — comparing it against a non-UUID string
  // (e.g. a slug, or the fixture's "on-slow-reading") makes Postgres raise
  // "invalid input syntax for type uuid" instead of just finding no match,
  // so only try that branch when `rawId` actually looks like one.
  const post = await db
    .selectFrom("post")
    .select("slug")
    .where((eb) =>
      isUuid
        ? eb.or([eb("id", "=", rawId.normalize("NFC")), eb("slug", "in", slugMatches)])
        : eb("slug", "in", slugMatches),
    )
    .where("publishedAt", "is not", null)
    .executeTakeFirst();

  return post?.slug ?? null;
}

export async function generateMetadata({
  params,
}: PageProps<"/p/[id]">): Promise<Metadata> {
  const { id } = await params;

  if (id !== articleReadingData.id) {
    return { title: "bookween" };
  }

  return {
    title: articleReadingData.title,
    description: articleReadingData.subtitle,
  };
}

export default async function ArticleRoute({ params, searchParams }: PageProps<"/p/[id]">) {
  const { id } = await params;

  if (id !== articleReadingData.id) {
    const slug = await findRealSlug(id);
    if (slug) {
      // A raw non-ASCII slug (e.g. Bengali) breaks `redirect()`'s Location
      // header outright (Node throws ERR_INVALID_CHAR building the response)
      // — a `<Link href>` with the same raw slug is fine since the browser
      // encodes it when navigating, but a server-set header needs it done
      // by hand. Confirmed this in production: it 500'd the moment a real
      // slug stopped being plain ASCII.
      // `src=profile` is forwarded — it's what tells the article route to
      // show the designed locked page for a members-only post opened from
      // the writer's profile instead of the feed's read-then-paywall flow.
      const { src } = await searchParams;
      const suffix = src === "profile" ? "?src=profile" : "";
      redirect(`/article/${encodeURIComponent(slug)}${suffix}`);
    }
    notFound();
  }

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <ArticleReadingPage />
    </div>
  );
}
