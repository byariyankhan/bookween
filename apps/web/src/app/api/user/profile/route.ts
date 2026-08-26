import { NextResponse } from "next/server";
import {
  formatUsdCents,
  MEMBERSHIP_MAX_USD_CENTS,
  MEMBERSHIP_MIN_USD_CENTS,
} from "@/lib/currency";
import { isLanguageId, LANGUAGES } from "@/lib/languages";
import { MAX_PROFILE_INTERESTS } from "@/lib/reading-interests";
import { normalizeInterests } from "@/server/taxonomy";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

async function getSession(request: Request) {
  return auth.api.getSession({ headers: request.headers });
}

export async function GET(request: Request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await db
    .selectFrom("profile")
    .select(["bio", "about", "location", "interests", "languages", "membershipPriceUsdCents"])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  return NextResponse.json({
    bio: profile?.bio ?? "",
    about: profile?.about ?? "",
    location: profile?.location ?? "",
    interests: profile?.interests ?? [],
    languages: profile?.languages ?? [],
    membershipPriceUsdCents: profile?.membershipPriceUsdCents ?? null,
  });
}

// Partial update — every field is independently optional, and only the
// fields actually present in the body are validated/written. This is what
// lets several different real callers (the Settings form, which sends all
// four fields at once; each of the three onboarding screens, which each
// only ever touch one field at a time) share this single endpoint instead
// of each needing to know/resend the current value of fields it isn't
// changing — and it's the same endpoint any future client (desktop, a
// native app) would call too.
export async function PATCH(request: Request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.profileUpdate, session.user.id);
  if (limited) return limited;

  const body = (await request.json()) as {
    bio?: unknown;
    about?: unknown;
    location?: unknown;
    interests?: unknown;
    languages?: unknown;
    membershipPriceUsdCents?: unknown;
  };

  const updates: {
    bio?: string | null;
    about?: string | null;
    location?: string | null;
    interests?: string[];
    languages?: string[];
    membershipPriceUsdCents?: number | null;
  } = {};

  if (body.bio !== undefined) {
    if (typeof body.bio !== "string" || body.bio.length > 500) {
      return NextResponse.json({ error: "Bio must be 500 characters or fewer." }, { status: 400 });
    }
    updates.bio = body.bio.trim() || null;
  }

  if (body.about !== undefined) {
    if (typeof body.about !== "string" || body.about.length > 3000) {
      return NextResponse.json({ error: "About must be 3000 characters or fewer." }, { status: 400 });
    }
    updates.about = body.about.trim() || null;
  }

  if (body.location !== undefined) {
    if (typeof body.location !== "string" || body.location.length > 100) {
      return NextResponse.json({ error: "Location must be 100 characters or fewer." }, { status: 400 });
    }
    updates.location = body.location.trim() || null;
  }

  if (body.interests !== undefined) {
    const requested =
      Array.isArray(body.interests) &&
      body.interests.length <= MAX_PROFILE_INTERESTS &&
      body.interests.every((value): value is string => typeof value === "string")
        ? (body.interests as string[])
        : null;
    // Validated against the LIVE taxonomy (contentCategory, 0055) — a
    // category the founder deactivates stops being pickable immediately.
    // Canonical primary SLUGS are what's stored; display labels or topic
    // slugs from older clients are normalized, never stored raw.
    const normalized = requested ? await normalizeInterests(requested) : null;
    if (!normalized) {
      return NextResponse.json(
        { error: `Interests must be up to ${MAX_PROFILE_INTERESTS} known categories.` },
        { status: 400 },
      );
    }
    updates.interests = normalized;
  }

  if (body.languages !== undefined) {
    if (
      !Array.isArray(body.languages) ||
      body.languages.length > LANGUAGES.length ||
      !body.languages.every((value): value is string => typeof value === "string" && isLanguageId(value))
    ) {
      return NextResponse.json({ error: "Languages must be known language ids." }, { status: 400 });
    }
    updates.languages = [...new Set(body.languages)];
  }

  if (body.membershipPriceUsdCents !== undefined) {
    if (
      body.membershipPriceUsdCents !== null &&
      (typeof body.membershipPriceUsdCents !== "number" ||
        !Number.isInteger(body.membershipPriceUsdCents) ||
        body.membershipPriceUsdCents < MEMBERSHIP_MIN_USD_CENTS ||
        body.membershipPriceUsdCents > MEMBERSHIP_MAX_USD_CENTS)
    ) {
      return NextResponse.json(
        {
          error: `Membership price must be between ${formatUsdCents(MEMBERSHIP_MIN_USD_CENTS)} and ${formatUsdCents(MEMBERSHIP_MAX_USD_CENTS)} per month.`,
        },
        { status: 400 },
      );
    }
    // Membership is a Writer feature — the same server-side role check the
    // publish gate uses, re-read fresh from the DB, so an unverified
    // account can't expose a membership card no UI would have offered it.
    const profile = await db
      .selectFrom("profile")
      .select(["verifiedCategory", "monetizedAt"])
      .where("userId", "=", session.user.id)
      .executeTakeFirst();
    if (!profile?.verifiedCategory) {
      return NextResponse.json(
        { error: "Only verified writers can offer memberships." },
        { status: 403 },
      );
    }
    // Turning membership ON additionally requires an APPROVED
    // monetization application (profile.monetizedAt, set only by the
    // staff decide endpoint — founder's rule: manual review is the gate,
    // never the thresholds alone). Turning it OFF (null) is always
    // allowed.
    if (body.membershipPriceUsdCents !== null && !profile.monetizedAt) {
      return NextResponse.json(
        { error: "Membership unlocks once your monetization application is approved." },
        { status: 403 },
      );
    }
    updates.membershipPriceUsdCents = body.membershipPriceUsdCents;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update." }, { status: 400 });
  }

  await db.updateTable("profile").set(updates).where("userId", "=", session.user.id).execute();

  return NextResponse.json(updates);
}
