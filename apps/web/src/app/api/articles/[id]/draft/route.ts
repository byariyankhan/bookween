import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { emptyTiptapDoc } from "@/lib/tiptap-content";
import {
  isPrimarySlug,
  isTopicOfPrimary,
  LEGACY_CATEGORY_TO_PRIMARY,
  MAX_TOPIC_TAGS,
  primaryLabel,
} from "@/lib/taxonomy";

const MAX_TAGS = 5;

function asStringArray(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string" && item.trim() !== "")
    .slice(0, max)
    .map((item) => item.trim());
}

export async function PUT(request: Request, { params }: RouteContext<"/api/articles/[id]/draft">) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // Founder's rule: only verified writers write — enforced at the API, not
  // just the editor UI, so a direct request can't create/edit drafts from
  // an unverified account. Fresh-read per call (same as the publish gate).
  const callerProfile = await db
    .selectFrom("profile")
    .select("verifiedCategory")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!callerProfile?.verifiedCategory) {
    return NextResponse.json(
      { error: "Only verified writers can write articles. Apply for verification from your profile." },
      { status: 403 },
    );
  }

  const { id } = await params;
  const existing = await db
    .selectFrom("post")
    .select(["authorId"])
    .where("id", "=", id)
    .executeTakeFirst();

  if (existing && existing.authorId !== session.user.id) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { title, subtitle, content, categoryTags, topicTags, keywords, coverImageUrl, coverImageCredit, language } =
    body as Record<string, unknown>;

  // Canonical taxonomy (src/lib/taxonomy.ts): the primary category arrives
  // as categoryTags[0] — a slug from the current editor, or a display label
  // from an older client — normalized to a primary slug either way. Topic
  // tags must be canonical topic slugs; unknown values are dropped, never
  // stored. categoryTags is written as a [primary label] mirror so older
  // display surfaces keep working.
  const rawPrimary = asStringArray(categoryTags, MAX_TAGS)[0] ?? null;
  const primarySlug = rawPrimary
    ? isPrimarySlug(rawPrimary)
      ? rawPrimary
      : (LEGACY_CATEGORY_TO_PRIMARY[rawPrimary] ?? null)
    : null;
  // Topics must belong to the chosen primary (founder rule) — anything
  // else is dropped server-side, so no client can attach off-category
  // topics to game matching.
  const topicSlugs = [
    ...new Set(
      asStringArray(topicTags, MAX_TOPIC_TAGS).filter((slug) => isTopicOfPrimary(slug, primarySlug)),
    ),
  ];

  const values = {
    title: typeof title === "string" ? title.slice(0, 300) : "",
    subtitle: typeof subtitle === "string" && subtitle.trim() !== "" ? subtitle.slice(0, 500) : null,
    content: content ?? emptyTiptapDoc(),
    categoryTags: primarySlug ? [primaryLabel(primarySlug)!] : [],
    primaryCategory: primarySlug,
    topicTags: topicSlugs,
    keywords: asStringArray(keywords, MAX_TAGS),
    coverImageUrl: typeof coverImageUrl === "string" ? coverImageUrl : null,
    coverImageCredit:
      typeof coverImageCredit === "string" && coverImageCredit.trim() !== ""
        ? coverImageCredit.trim().slice(0, 240)
        : null,
    language: typeof language === "string" && language.trim() !== "" ? language.trim() : null,
  };

  // Atomic upsert, not a select-then-branch — the editor can fire overlapping
  // saves (a debounced autosave still in flight when Ctrl+S or Publish
  // triggers another one), and a manual "insert if the earlier SELECT found
  // nothing" race would occasionally hit `duplicate key value violates
  // unique constraint "post_pkey"` when two such requests both saw no row
  // yet. `ON CONFLICT DO UPDATE` makes Postgres itself the single source of
  // truth for "does this row exist", closing the race regardless of timing.
  // /write/[id] hands the editor a fresh, never-persisted id (see
  // src/app/(public)/write/page.tsx) — the first autosave is what actually
  // creates the row, rather than a separate create-draft endpoint.
  await db
    .insertInto("post")
    .values({
      id,
      authorId: session.user.id,
      slug: `draft-${id}`,
      excerpt: null,
      publishedAt: null,
      ...values,
    })
    .onConflict((oc) =>
      oc.column("id").doUpdateSet({ ...values, updatedAt: new Date() }),
    )
    .execute();

  return NextResponse.json({ savedAt: new Date().toISOString() });
}
