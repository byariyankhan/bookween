import { NextResponse } from "next/server";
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
    .select(["bio", "location", "interests"])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  return NextResponse.json({
    bio: profile?.bio ?? "",
    location: profile?.location ?? "",
    interests: profile?.interests ?? [],
  });
}

export async function PATCH(request: Request) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await request.json()) as { bio?: unknown; location?: unknown; interests?: unknown };
  if (typeof body.bio !== "string" || body.bio.length > 500) {
    return NextResponse.json({ error: "Bio must be 500 characters or fewer." }, { status: 400 });
  }
  if (typeof body.location !== "string" || body.location.length > 100) {
    return NextResponse.json({ error: "Location must be 100 characters or fewer." }, { status: 400 });
  }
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

  const interests = [...new Set(body.interests)];

  await db
    .updateTable("profile")
    .set({ bio: body.bio.trim() || null, location: body.location.trim() || null, interests })
    .where("userId", "=", session.user.id)
    .execute();

  return NextResponse.json({ bio: body.bio.trim(), location: body.location.trim(), interests });
}
