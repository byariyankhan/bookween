import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { db } from "@/server/db/client";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { getMonetizationAccess } from "@/server/monetization-access";

// Where a payout should go, kept deliberately provider-neutral: no payment
// provider has been chosen, and nothing stored here could move money on its
// own. A kind, a label the writer will recognise on their own statement, and
// the last four digits so staff and writer can confirm they mean the same
// account. When a provider is chosen, its identifiers get added alongside
// these rather than replacing them.

const KINDS = new Set(["bank", "mobile"]);

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const accounts = await db
    .selectFrom("payoutAccount")
    .select(["id", "kind", "label", "last4", "createdAt"])
    .where("userId", "=", session.user.id)
    .orderBy("createdAt", "desc")
    .execute();

  return NextResponse.json({ accounts });
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const limited = await enforceRateLimit(request, RATE_LIMITS.money, session.user.id);
  if (limited) return limited;

  const access = await getMonetizationAccess(session.user.id);
  if (!access.isVerifiedPublisher) {
    return NextResponse.json({ error: "Not a verified publisher" }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    kind?: unknown;
    label?: unknown;
    last4?: unknown;
  };

  const kind = typeof body.kind === "string" ? body.kind : "";
  if (!KINDS.has(kind)) {
    return NextResponse.json({ error: "Choose a payout method." }, { status: 400 });
  }

  const label = typeof body.label === "string" ? body.label.trim() : "";
  if (label.length < 2 || label.length > 80) {
    return NextResponse.json(
      { error: "Give the account a name between 2 and 80 characters." },
      { status: 400 },
    );
  }

  // Digits only, and only the last four: this is for recognition, not for
  // reconstructing an account number. Anything longer is refused rather than
  // truncated, so a writer who pastes a full number is told, not silently
  // half-stored.
  const rawLast4 = typeof body.last4 === "string" ? body.last4.trim() : "";
  if (rawLast4 && !/^\d{4}$/.test(rawLast4)) {
    return NextResponse.json(
      { error: "Enter only the last 4 digits, or leave it blank." },
      { status: 400 },
    );
  }

  const id = uuidv7();
  await db
    .insertInto("payoutAccount")
    .values({ id, userId: session.user.id, kind: kind as "bank" | "mobile", label, last4: rawLast4 || null })
    .execute();

  return NextResponse.json({ id });
}
