import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { enforceRateLimit } from "@/server/rate-limit";

// The founder's rule, in one place: only a verified writer writes.
//
// It used to be nine copies — four API routes and five pages each did the
// same session read, the same fresh `profile.verifiedCategory` lookup and
// the same refusal, differing only in the sentence. Nine copies of a gate
// is nine places a future column rename can miss one, and the one it
// misses is the one that lets an unverified account through. The check is
// still a fresh read per request, never trusted from the client.

type Session = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;
type RateLimitPolicy = Parameters<typeof enforceRateLimit>[1];

async function verifiedProfile(userId: string) {
  return db
    .selectFrom("profile")
    .select(["verifiedCategory", "membershipPriceUsdCents"])
    .where("userId", "=", userId)
    .executeTakeFirst();
}

// API form. Session → the route's own rate-limit policy → the writer check,
// in that order, because that is the order every route already used: an
// anonymous caller must not spend a rate-limit slot, and the limit must
// bite before a database read.
export async function requireWriterSession(
  request: Request,
  policy: RateLimitPolicy,
  denied: string,
): Promise<{ ok: true; session: Session } | { ok: false; response: NextResponse }> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not authenticated" }, { status: 401 }),
    };
  }

  const limited = await enforceRateLimit(request, policy, session.user.id);
  if (limited) return { ok: false, response: limited };

  const profile = await verifiedProfile(session.user.id);
  if (!profile?.verifiedCategory) {
    return { ok: false, response: NextResponse.json({ error: denied }, { status: 403 }) };
  }

  return { ok: true, session };
}

// Page form. A signed-out visitor goes to /login; a reader goes to the
// verification application — the same wall every Write entry point has.
// Returns the profile columns the editor screens need so they do not
// re-read them.
export async function requireWriterPage(): Promise<{
  session: Session;
  profile: { verifiedCategory: string; membershipPriceUsdCents: number | null };
}> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const profile = await verifiedProfile(session.user.id);
  if (!profile?.verifiedCategory) redirect("/verify-author");

  return {
    session,
    profile: {
      verifiedCategory: profile.verifiedCategory,
      membershipPriceUsdCents: profile.membershipPriceUsdCents,
    },
  };
}
