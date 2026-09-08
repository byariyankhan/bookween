import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { revokeDevice } from "@/server/message-keys";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// Remove one of the caller's own devices.
//
// Scoped to the caller's own rows, so this cannot reach another person's
// devices however the id is chosen — a missing row and someone else's row give
// the same 404, which is also what stops this being used to test whether a
// device id exists.
//
// What it does NOT do is delete the envelopes already addressed to that device.
// They are unreadable by anyone else anyway, and removing them would rewrite
// what the OTHER participant sees in a thread. Revoking a device stops future
// messages reaching it; it does not reach back into the past.
//
// And it does not end that device's SESSION. Signing a device out and taking
// away its ability to read are different acts — see contract/authentication.md
// for the session half. A reader who wants both does both, and the screen
// should say so rather than quietly doing one and calling it the other.
export async function DELETE(
  request: Request,
  { params }: RouteContext<"/api/v1/me/devices/[deviceId]">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated", code: "NOT_AUTHENTICATED" }, { status: 401 });

  const limited = await enforceRateLimit(request, RATE_LIMITS.profileUpdate, session.user.id);
  if (limited) return limited;

  const { deviceId } = await params;
  const removed = await revokeDevice(session.user.id, deviceId);
  if (!removed) {
    return NextResponse.json({ error: "Device not found", code: "DEVICE_NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json({ removed: true });
}
