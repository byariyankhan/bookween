import { NextResponse } from "next/server";
import { uuidv7 } from "uuidv7";
import { db } from "@/server/db/client";
import { auth } from "@/server/auth";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { getMonetizationAccess } from "@/server/monetization-access";

// Where a payout should go. Since 0071 (founder's rule, 2026-09-02) this
// holds what a manual transfer actually needs — holder name, the full
// bank account number, and any branch/reference — because staff pay
// writers by hand from the Payouts screen. The writer-facing form offers
// bank accounts only; that is what the founder asked for. The asymmetry is deliberate:
// POST takes the full details in, GET hands back only label + last4, so
// the number itself never rides back to a browser session that only
// needs to recognise the account.

const KINDS = new Set(["bank", "mobile"]);

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const accounts = await db
    .selectFrom("payoutAccount")
    .select(["id", "kind", "label", "last4", "holderName", "createdAt"])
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
    holderName?: unknown;
    accountNumber?: unknown;
    extra?: unknown;
  };

  const kind = typeof body.kind === "string" ? body.kind : "";
  if (!KINDS.has(kind)) {
    return NextResponse.json({ error: "Choose a payout method." }, { status: 400 });
  }

  const label = typeof body.label === "string" ? body.label.trim() : "";
  if (label.length < 2 || label.length > 80) {
    return NextResponse.json(
      { error: "Enter the bank name (2–80 characters)." },
      { status: 400 },
    );
  }

  const holderName = typeof body.holderName === "string" ? body.holderName.trim() : "";
  if (holderName.length < 2 || holderName.length > 80) {
    return NextResponse.json(
      { error: "Enter the account holder's name exactly as the account shows it." },
      { status: 400 },
    );
  }

  // Spaces and dashes are how people copy numbers; strip them and keep the
  // identifier. Alphanumeric because IBANs exist; length caps generous
  // enough for any real bank (an IBAN can reach 34 characters).
  const rawNumber = typeof body.accountNumber === "string" ? body.accountNumber : "";
  const accountNumber = rawNumber.replace(/[\s-]/g, "");
  if (!/^[A-Za-z0-9]{6,34}$/.test(accountNumber)) {
    return NextResponse.json(
      { error: "Enter the full account number (6–34 letters/digits)." },
      { status: 400 },
    );
  }

  const extra = typeof body.extra === "string" ? body.extra.trim().slice(0, 200) : "";

  const id = uuidv7();
  await db
    .insertInto("payoutAccount")
    .values({
      id,
      userId: session.user.id,
      kind: kind as "bank" | "mobile",
      label,
      holderName,
      accountNumber,
      extra: extra || null,
      last4: accountNumber.slice(-4),
    })
    .execute();

  return NextResponse.json({ id });
}
