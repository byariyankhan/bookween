import { NextResponse } from "next/server";
import { normalizeMutedTypes } from "@/lib/notification-prefs";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// 11.08 Notification Settings. Reads and writes the one column
// (profile.mutedNotificationTypes) that createNotification consults.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const row = await db
    .selectFrom("profile")
    .select("mutedNotificationTypes")
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  return NextResponse.json({ muted: normalizeMutedTypes(row?.mutedNotificationTypes) });
}

export async function PATCH(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.profileUpdate, session.user.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => null)) as { muted?: unknown } | null;
  if (!body || !Array.isArray(body.muted)) {
    return NextResponse.json({ error: "Send a `muted` array." }, { status: 400 });
  }

  // Normalized, not trusted: an unknown type in the request is dropped
  // rather than stored, so the column can only ever hold values something
  // actually reads.
  const muted = normalizeMutedTypes(body.muted);

  await db
    .updateTable("profile")
    .set({ mutedNotificationTypes: muted })
    .where("userId", "=", session.user.id)
    .execute();

  return NextResponse.json({ muted });
}
