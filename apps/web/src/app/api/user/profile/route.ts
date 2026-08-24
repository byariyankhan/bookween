import { NextResponse } from "next/server";
import { isLanguageId, LANGUAGES } from "@/lib/languages";
import { isReadingInterest, MAX_PROFILE_INTERESTS } from "@/lib/reading-interests";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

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
    .select(["bio", "about", "location", "interests", "languages", "membershipPriceBdt"])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  return NextResponse.json({
    bio: profile?.bio ?? "",
    about: profile?.about ?? "",
    location: profile?.location ?? "",
    interests: profile?.interests ?? [],
    languages: profile?.languages ?? [],
    membershipPriceBdt: profile?.membershipPriceBdt ?? null,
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

  const body = (await request.json()) as {
    bio?: unknown;
    about?: unknown;
    location?: unknown;
    interests?: unknown;
    languages?: unknown;
    membershipPriceBdt?: unknown;
  };

  const updates: {
    bio?: string | null;
    about?: string | null;
    location?: string | null;
    interests?: string[];
    languages?: string[];
    membershipPriceBdt?: number | null;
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
    if (
      !Array.isArray(body.interests) ||
      body.interests.length > MAX_PROFILE_INTERESTS ||
      !body.interests.every((value): value is string => typeof value === "string" && isReadingInterest(value))
    ) {
      return NextResponse.json(
        { error: `Interests must be up to ${MAX_PROFILE_INTERESTS} known topics.` },
        { status: 400 },
      );
    }
    updates.interests = [...new Set(body.interests)];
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

  if (body.membershipPriceBdt !== undefined) {
    if (
      body.membershipPriceBdt !== null &&
      (typeof body.membershipPriceBdt !== "number" ||
        !Number.isInteger(body.membershipPriceBdt) ||
        body.membershipPriceBdt < 1 ||
        body.membershipPriceBdt > 100000)
    ) {
      return NextResponse.json(
        { error: "Membership price must be a whole amount between ৳1 and ৳100,000." },
        { status: 400 },
      );
    }
    // Membership is a Writer feature — the same server-side role check the
    // publish gate uses, re-read fresh from the DB, so an unverified
    // account can't expose a membership card no UI would have offered it.
    const profile = await db
      .selectFrom("profile")
      .select("verifiedCategory")
      .where("userId", "=", session.user.id)
      .executeTakeFirst();
    if (!profile?.verifiedCategory) {
      return NextResponse.json(
        { error: "Only verified writers can offer memberships." },
        { status: 403 },
      );
    }
    updates.membershipPriceBdt = body.membershipPriceBdt;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No fields to update." }, { status: 400 });
  }

  await db.updateTable("profile").set(updates).where("userId", "=", session.user.id).execute();

  return NextResponse.json(updates);
}
