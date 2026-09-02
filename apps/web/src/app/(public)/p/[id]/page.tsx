import { notFound, redirect } from "next/navigation";
import { slugLookupCandidates } from "@/lib/slugify";
import { db } from "@/server/db/client";

// `/p/{id}` is the address a card links to (post-card.tsx). It never
// renders anything: a real published post is sent on to its canonical
// `/article/{slug}` page, and anything else is a 404.
//
// It used to also render a hand-written demo article at /p/on-slow-reading
// — a fake essay with fake comments, statically generated and reachable on
// the live site. That is gone with the fixture data it was built on.
//
// Without force-dynamic, Next caches whichever slug this redirected to the
// first time a given post's /p/{id} was visited (a raw Kysely query is not
// a fetch() Next can see), so a slug corrected later would keep 307-ing to
// the stale one forever. Confirmed in production once.
export const dynamic = "force-dynamic";

// `id` is a real post's uuid (what PostPreview.id holds — see
// server/post-preview.ts) or, for an old link, its slug.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function findRealSlug(rawId: string) {
  // UUIDs are plain ASCII, but a slug used as an old-style id can be
  // non-ASCII — see slugLookupCandidates.
  const isUuid = UUID_PATTERN.test(rawId.normalize("NFC"));
  const slugMatches = slugLookupCandidates(rawId);
  // `post.id` is a uuid column: comparing it against a non-UUID string makes
  // Postgres raise "invalid input syntax for type uuid" rather than simply
  // not matching, so that branch only runs when rawId looks like one.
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

export default async function ArticleRoute({ params }: PageProps<"/p/[id]">) {
  const { id } = await params;
  const slug = await findRealSlug(id);
  if (!slug) notFound();

  // A raw non-ASCII slug breaks redirect()'s Location header outright (Node
  // throws ERR_INVALID_CHAR building the response) — a <Link href> with the
  // same raw slug is fine because the browser encodes it, but a server-set
  // header needs it done by hand. Confirmed in production the moment a real
  // slug stopped being plain ASCII.
  redirect(`/article/${encodeURIComponent(slug)}`);
}
