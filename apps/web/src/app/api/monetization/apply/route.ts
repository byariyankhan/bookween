import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import {
  MONETIZATION_MIN_FOLLOWERS,
  MONETIZATION_MIN_QUALIFIED_VIEWS,
} from "@/lib/earnings";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { isMonetizationEligible } from "@/server/earnings";

// A writer's "Apply for Monetization" click — creates the real pending
// application the staff queue reviews. Verified writers only (readers get
// the non-writer popup, and this 403 backs that up server-side), and —
// founder's correction after live testing — ONLY once both eligibility
// thresholds are actually met: an application below the criteria must be
// impossible, not merely discouraged, so the check lives here and not
// just in the UI. One pending application per user, guaranteed by the
// partial unique index; a rejected applicant may apply again (new row).
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const profile = await db
    .selectFrom("profile")
    .select(["verifiedCategory", "monetizedAt"])
    .where("userId", "=", session.user.id)
    .executeTakeFirst();

  if (!profile?.verifiedCategory) {
    return NextResponse.json(
      { error: "Monetization is for verified publishers. Apply for verification first." },
      { status: 403 },
    );
  }
  if (profile.monetizedAt) {
    return NextResponse.json({ status: "approved" });
  }

  const existing = await db
    .selectFrom("monetizationApplication")
    .select("status")
    .where("userId", "=", session.user.id)
    .where("status", "=", "pending")
    .executeTakeFirst();
  if (existing) {
    return NextResponse.json({ status: "pending" });
  }

  if (!(await isMonetizationEligible(session.user.id))) {
    return NextResponse.json(
      {
        error: `You can apply once you reach ${MONETIZATION_MIN_FOLLOWERS.toLocaleString("en-US")} followers and ${MONETIZATION_MIN_QUALIFIED_VIEWS.toLocaleString("en-US")} qualified views.`,
      },
      { status: 403 },
    );
  }

  try {
    await db
      .insertInto("monetizationApplication")
      .values({ id: uuidv7(), userId: session.user.id })
      .execute();
  } catch (error) {
    // The partial unique index backstops a double-click race — a
    // concurrent insert means the application already exists, which is
    // the caller's desired end state.
    if (!(error instanceof Error && "code" in error && error.code === "23505")) throw error;
  }

  return NextResponse.json({ status: "pending" });
}
