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
    .select(["authorId", "primaryCategory", "topicTags"])
    .where("id", "=", id)
    .executeTakeFirst();

  if (existing && existing.authorId !== session.user.id) {
    return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const patch = body as Record<string, unknown>;
  const sent = (key: string) => Object.prototype.hasOwnProperty.call(patch, key);

  // THIS ENDPOINT IS A PARTIAL UPDATE, and it has to be.
  //
  // It used to write every column on every call, filling anything the
  // caller omitted with a default — so the Publish Settings screen, which
  // sends only the fields it owns (category, topics, language, series,
  // cover), silently reset `title` to "" and `content` to an empty
  // document. A writer who set a category after typing their article got
  // the article back blank. That was live on both widths; it is the bug
  // the founder reported on 2026-08-28.
  //
  // The earlier fix for the same hazard went the other way — the editor
  // was taught to carry `coverImageAlt` so its autosave would not null
  // what the publish screen had written. That only patched one field in
  // one direction. Writing only what was actually sent fixes it for every
  // field and every future caller, which is the property that was missing.
  const values: Record<string, unknown> = {};

  if (sent("title")) {
    values.title = typeof patch.title === "string" ? patch.title.slice(0, 300) : "";
  }
  if (sent("subtitle")) {
    values.subtitle =
      typeof patch.subtitle === "string" && patch.subtitle.trim() !== ""
        ? patch.subtitle.slice(0, 500)
        : null;
  }
  if (sent("content")) {
    values.content = patch.content ?? emptyTiptapDoc();
  }
  if (sent("keywords")) {
    values.keywords = asStringArray(patch.keywords, MAX_TAGS);
  }
  if (sent("coverImageUrl")) {
    values.coverImageUrl = typeof patch.coverImageUrl === "string" ? patch.coverImageUrl : null;
  }
  if (sent("coverImageCredit")) {
    values.coverImageCredit =
      typeof patch.coverImageCredit === "string" && patch.coverImageCredit.trim() !== ""
        ? patch.coverImageCredit.trim().slice(0, 240)
        : null;
  }
  // 06.08 — what the picture shows, for a reader who cannot see it.
  // Distinct from the credit line, which says who made it.
  if (sent("coverImageAlt")) {
    values.coverImageAlt =
      typeof patch.coverImageAlt === "string" && patch.coverImageAlt.trim() !== ""
        ? patch.coverImageAlt.trim().slice(0, MAX_COVER_ALT_LENGTH)
        : null;
  }
  if (sent("language")) {
    values.language =
      typeof patch.language === "string" && patch.language.trim() !== ""
        ? patch.language.trim()
        : null;
  }
  // Public or member-only, chosen in the editor's Publish Settings sidebar
  // (269:1066) as well as on the publish screen. Both write it here, so
  // the two cannot disagree; the publish endpoint still re-checks that the
  // writer's membership is actually open before a member-only article goes
  // live.
  if (sent("visibility")) {
    values.visibility = patch.visibility === "members" ? "members" : "public";
  }

  // Optional series membership (0057) — the id must be one of the CALLER's
  // own series, re-checked per save, so no client can attach a post to
  // another writer's series. Anything unknown/foreign saves as null.
  if (sent("seriesId")) {
    let resolvedSeriesId: string | null = null;
    if (typeof patch.seriesId === "string" && /^[0-9a-f-]{36}$/i.test(patch.seriesId)) {
      const ownSeries = await db
        .selectFrom("series")
        .select("id")
        .where("id", "=", patch.seriesId)
        .where("userId", "=", session.user.id)
        .executeTakeFirst();
      resolvedSeriesId = ownSeries?.id ?? null;
    }
    values.seriesId = resolvedSeriesId;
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
  //
  // The two travel together: topics are only meaningful against a primary,
  // so a call that sends topics without a category is resolved against the
  // category already on the row.
  if (sent("categoryTags") || sent("topicTags")) {
    let primarySlug: string | null;
    if (sent("categoryTags")) {
      const rawPrimary = asStringArray(patch.categoryTags, MAX_TAGS)[0] ?? null;
      const resolvedPrimary = await resolveActivePrimary(rawPrimary);
      primarySlug = resolvedPrimary?.slug ?? null;
      values.categoryTags = resolvedPrimary ? [resolvedPrimary.label] : [];
      values.primaryCategory = primarySlug;
    } else {
      primarySlug = existing?.primaryCategory ?? null;
    }

    const rawTopics = sent("topicTags")
      ? asStringArray(patch.topicTags, MAX_TOPIC_TAGS)
      : (existing?.topicTags ?? []);
    values.topicTags = primarySlug
      ? [...new Set(await filterActiveTopicsOf(primarySlug, rawTopics))]
      : [];
  }

  // A brand-new row still needs a complete set of columns; only the ones
  // the caller did not send fall back to these.
  const insertDefaults = {
    title: "",
    subtitle: null,
    content: emptyTiptapDoc(),
    categoryTags: [] as string[],
    primaryCategory: null,
    topicTags: [] as string[],
    keywords: [] as string[],
    coverImageUrl: null,
    coverImageCredit: null,
    coverImageAlt: null,
    language: null,
    seriesId: null,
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
      ...insertDefaults,
      ...values,
    })
    .onConflict((oc) =>
      oc.column("id").doUpdateSet({ ...values, updatedAt: new Date() }),
    )
    .execute();

  return NextResponse.json({ savedAt: new Date().toISOString() });
}
