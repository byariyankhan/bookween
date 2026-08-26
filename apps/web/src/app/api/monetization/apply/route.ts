import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

// A writer's "Apply for Monetization" click — creates the real pending
// application the staff queue reviews. Verified writers only (readers get
// the non-writer popup, and this 403 backs that up server-side).
// Founder's flow (2026-08-26, superseding the earlier thresholds-first
// rule): a writer applies ONCE, any time — no threshold gate here. The
// pending application then tracks their live numbers on the progress
// screen, and the admin queue's live Ready/Below badge surfaces it for
// review automatically the moment both thresholds are met — no second
// apply. One pending application per user (partial unique index); a
// rejected applicant may apply again (new row).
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
