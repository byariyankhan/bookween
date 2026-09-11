import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { hasMessageKey, publishMessageKey } from "@/server/message-keys";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";
import type { PublicKeyJwk } from "@/lib/message-crypto";

// This DEVICE announcing the public half of its message key, and asking
// whether it has announced one.
//
// Per device since 0075. Before that a browser replaced the user's single row,
// so a reader with a phone and a laptop silently lost the ability to read on
// whichever they had used less recently.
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

// A device id is minted by the device and never by us, so it is bounded rather
// than parsed: long enough for a uuid, short enough that it cannot be used as
// storage, and restricted to characters that cannot confuse a URL or a log
// line. "legacy" passes, which it must: it is the id 0075 backfilled onto every
// browser that predated it, and it arrives here as the `replaces` a browser
// names while moving off it.
function isDeviceId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{4,64}$/.test(value);
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  // The question is "has THIS device published", so the device has to say who
  // it is. Without one the honest answer is no: a caller that has not minted a
  // device id has certainly not published a key for it.
  const deviceId = new URL(request.url).searchParams.get("deviceId");
  if (!deviceId) return NextResponse.json({ published: false });

  return NextResponse.json({ published: await hasMessageKey(session.user.id, deviceId) });
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const limited = await enforceRateLimit(request, RATE_LIMITS.profileUpdate, session.user.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => ({}))) as {
    publicKeyJwk?: unknown;
    deviceId?: unknown;
    label?: unknown;
    replaces?: unknown;
  };
  if (!isPublicKeyJwk(body.publicKeyJwk)) {
    return NextResponse.json({ error: "Invalid public key", code: "INVALID_PUBLIC_KEY" }, { status: 400 });
  }
  if (!isDeviceId(body.deviceId)) {
    return NextResponse.json({ error: "Invalid device id", code: "INVALID_DEVICE_ID" }, { status: 400 });
  }

  await publishMessageKey(
    session.user.id,
    body.deviceId,
    body.publicKeyJwk,
    typeof body.label === "string" && body.label.trim() ? body.label.trim().slice(0, 60) : null,
    // A browser moving off the shared `legacy` id names the row it already
    // owns so it is renamed rather than twinned. Bounded the same way as any
    // device id, and scoped to this session's own user inside.
    isDeviceId(body.replaces) ? body.replaces : null,
  );
  return NextResponse.json({ published: true });
}
