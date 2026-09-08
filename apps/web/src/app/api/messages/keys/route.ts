import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { hasMessageKey, publishMessageKey } from "@/server/message-keys";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import type { PublicKeyJwk } from "@/lib/message-crypto";

// This browser announcing the public half of its message key, and asking
// whether it has ever announced one.
//
// A user can only ever write their OWN key: the row is keyed by the session's
// user id and the body is not consulted for identity. Publishing someone
// else's key would let an attacker put their own public key where a
// recipient's should be and read everything sent afterwards, which is the
// one attack this endpoint has to make impossible.
function isPublicKeyJwk(value: unknown): value is PublicKeyJwk {
  if (typeof value !== "object" || value === null) return false;
  const jwk = value as Record<string, unknown>;
  return (
    jwk.kty === "EC" &&
    jwk.crv === "P-256" &&
    typeof jwk.x === "string" &&
    typeof jwk.y === "string" &&
    // Base64url of a P-256 coordinate is always 43 characters. Anything
    // else is not a point on this curve and is refused rather than stored
    // for some future import to choke on.
    jwk.x.length === 43 &&
    jwk.y.length === 43 &&
    /^[A-Za-z0-9_-]+$/.test(jwk.x) &&
    /^[A-Za-z0-9_-]+$/.test(jwk.y)
  );
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  return NextResponse.json({ published: await hasMessageKey(session.user.id) });
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const limited = await enforceRateLimit(request, RATE_LIMITS.profileUpdate, session.user.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => ({}))) as { publicKeyJwk?: unknown };
  if (!isPublicKeyJwk(body.publicKeyJwk)) {
    return NextResponse.json({ error: "Invalid public key" }, { status: 400 });
  }

  await publishMessageKey(session.user.id, body.publicKeyJwk);
  return NextResponse.json({ published: true });
}
