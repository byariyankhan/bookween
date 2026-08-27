import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { MAX_COVER_ALT_LENGTH } from "@/lib/publish-validation";
import { db } from "@/server/db/client";
import { emptyTiptapDoc } from "@/lib/tiptap-content";
import { MAX_TOPIC_TAGS } from "@/lib/taxonomy";
import { filterActiveTopicsOf, resolveActivePrimary } from "@/server/taxonomy";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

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

  const limited = await enforceRateLimit(request, RATE_LIMITS.draftSave, session.user.id);
  if (limited) return limited;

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

  const { title, subtitle, content, categoryTags, topicTags, keywords, coverImageUrl, coverImageCredit, coverImageAlt, language, seriesId } =
    body as Record<string, unknown>;

  // Optional series membership (0057) — the id must be one of the CALLER's
  // own series, re-checked per save, so no client can attach a post to
  // another writer's series. Anything unknown/foreign saves as null.
  let resolvedSeriesId: string | null = null;
  if (typeof seriesId === "string" && /^[0-9a-f-]{36}$/i.test(seriesId)) {
    const ownSeries = await db
      .selectFrom("series")
      .select("id")
      .where("id", "=", seriesId)
      .where("userId", "=", session.user.id)
      .executeTakeFirst();
    resolvedSeriesId = ownSeries?.id ?? null;
  }

  // Canonical taxonomy — DB-backed since 0055 (server/taxonomy.ts): the
  // primary category arrives as categoryTags[0] — a slug from the current
  // editor, or a display label from an older client — resolved against the
  // LIVE contentCategory table (active rows only, so a category the
  // founder just deactivated stops validating without a deploy). Topic
  // tags must be active topics OF that primary (founder rule) — anything
  // else is dropped server-side, so no client can attach off-category
  // topics to game matching. categoryTags is written as a [primary label]
  // mirror so older display surfaces keep working.
  const rawPrimary = asStringArray(categoryTags, MAX_TAGS)[0] ?? null;
  const resolvedPrimary = await resolveActivePrimary(rawPrimary);
  const primarySlug = resolvedPrimary?.slug ?? null;
  const topicSlugs = primarySlug
    ? [...new Set(await filterActiveTopicsOf(primarySlug, asStringArray(topicTags, MAX_TOPIC_TAGS)))]
    : [];

  const values = {
    title: typeof title === "string" ? title.slice(0, 300) : "",
    subtitle: typeof subtitle === "string" && subtitle.trim() !== "" ? subtitle.slice(0, 500) : null,
    content: content ?? emptyTiptapDoc(),
    categoryTags: resolvedPrimary ? [resolvedPrimary.label] : [],
    primaryCategory: primarySlug,
    topicTags: topicSlugs,
    keywords: asStringArray(keywords, MAX_TAGS),
    coverImageUrl: typeof coverImageUrl === "string" ? coverImageUrl : null,
    coverImageCredit:
      typeof coverImageCredit === "string" && coverImageCredit.trim() !== ""
        ? coverImageCredit.trim().slice(0, 240)
        : null,
    // 06.08 — what the picture shows, for a reader who cannot see it.
    // Distinct from the credit line, which says who made it.
    coverImageAlt:
      typeof coverImageAlt === "string" && coverImageAlt.trim() !== ""
        ? coverImageAlt.trim().slice(0, MAX_COVER_ALT_LENGTH)
        : null,
    language: typeof language === "string" && language.trim() !== "" ? language.trim() : null,
    seriesId: resolvedSeriesId,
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
