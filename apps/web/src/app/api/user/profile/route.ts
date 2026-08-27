import { NextResponse } from "next/server";
import {
  formatUsdCents,
  MEMBERSHIP_MAX_USD_CENTS,
  MEMBERSHIP_MIN_USD_CENTS,
} from "@/lib/currency";
import { isCountryCode } from "@/lib/geo";
import { isLanguageId, LANGUAGES } from "@/lib/languages";
import { MAX_PROFILE_INTERESTS } from "@/lib/reading-interests";
import { isRegionOf, locationLabel } from "@/server/geo";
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
    .select([
      "bio",
      "about",
      "location",
      "countryCode",
      "regionCode",
      "interests",
      "languages",
      "membershipPriceUsdCents",
    ])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  return NextResponse.json({
    bio: profile?.bio ?? "",
    about: profile?.about ?? "",
    // The legacy typed string, still returned for the profile pages that
    // fall back to it. New clients read the codes.
    location: profile?.location ?? "",
    countryCode: profile?.countryCode ?? null,
    regionCode: profile?.regionCode ?? null,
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
    countryCode?: unknown;
    regionCode?: unknown;
    interests?: unknown;
    languages?: unknown;
    membershipPriceUsdCents?: unknown;
  };

  const updates: {
    bio?: string | null;
    about?: string | null;
    countryCode?: string;
    regionCode?: string;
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

  // Country and region move together, never one at a time. A country
  // without a region is not an answer — the question is which part of the
  // country — and a region alone cannot be checked against anything. The
  // pair is also what the onboarding gate looks for, so allowing half of it
  // would let someone through with a location nobody chose.
  if (body.countryCode !== undefined || body.regionCode !== undefined) {
    const countryCode = body.countryCode;
    const regionCode = body.regionCode;
    if (typeof countryCode !== "string" || typeof regionCode !== "string") {
      return NextResponse.json(
        { error: "Send a country and a region together." },
        { status: 400 },
      );
    }
    if (!isCountryCode(countryCode)) {
      return NextResponse.json({ error: "Unknown country." }, { status: 400 });
    }
    // The region has to belong to the country that came with it. Without
    // this, "BD" + "AL" saves cleanly and reads back as Bangladesh with an
    // Alabama-shaped region code that no lookup will ever resolve.
    if (!isRegionOf(countryCode, regionCode)) {
      return NextResponse.json(
        { error: "That region is not in the country you chose." },
        { status: 400 },
      );
    }
    updates.countryCode = countryCode;
    updates.regionCode = regionCode;
  }

  if (body.interests !== undefined) {
    const requested =
      Array.isArray(body.interests) &&
      // At least one. Onboarding requires interests, so accepting an empty
      // list here would be a way to un-answer a required question from
      // Settings and land back at the gate on the next page load.
      body.interests.length > 0 &&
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
        { error: `Choose between 1 and ${MAX_PROFILE_INTERESTS} interests.` },
        { status: 400 },
      );
    }
    updates.interests = normalized;
  }

  if (body.languages !== undefined) {
    if (
      !Array.isArray(body.languages) ||
      // Same rule as interests: at least one, for the same reason.
      body.languages.length === 0 ||
      body.languages.length > LANGUAGES.length ||
      !body.languages.every((value): value is string => typeof value === "string" && isLanguageId(value))
    ) {
      return NextResponse.json(
        { error: "Choose at least one language you read in." },
        { status: 400 },
      );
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
      .select(["verifiedCategory"])
      .where("userId", "=", session.user.id)
      .executeTakeFirst();
    if (!profile?.verifiedCategory) {
      return NextResponse.json(
        { error: "Only verified writers can offer memberships." },
        { status: 403 },
      );
    }
    // Nothing further. Under the model this replaced, turning membership on
    // ALSO required an approved monetization application on top of
    // verification — a second gate the new model deletes outright:
    // verification is the access gate, and a verified publisher can offer
    // memberships immediately.
    updates.membershipPriceUsdCents = body.membershipPriceUsdCents;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update." }, { status: 400 });
  }

  await db.updateTable("profile").set(updates).where("userId", "=", session.user.id).execute();

  return NextResponse.json({
    ...updates,
    ...(updates.countryCode
      ? { locationLabel: locationLabel(updates.countryCode, updates.regionCode ?? null) }
      : {}),
  });
}
