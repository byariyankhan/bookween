import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { listUserDevices } from "@/server/message-keys";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// The reader's own devices — everywhere they can read their messages.
//
// A first-party route rather than Better-Auth's /list-sessions, which cannot do
// this job: it runs behind freshSessionMiddleware with a default freshAge of 24
// hours, so every real device-list request gets 403 SESSION_NOT_FRESH. It works
// perfectly on the session you just created and is broken by the next morning.
//
// It returns `deviceId` and never the public key, let alone anything private.
// The id is what the DELETE below addresses; the key is nobody's business on a
// settings screen.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Not authenticated", code: "NOT_AUTHENTICATED" }, { status: 401 });

  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session.user.id);
  if (limited) return limited;

  const devices = await listUserDevices(session.user.id);
  return NextResponse.json({
    devices: devices.map((device) => ({
      deviceId: device.deviceId,
      // Null when the device never told us what it was. Never invented — a
      // made-up name on this screen is worse than none, because the reader
      // would use it to decide what to remove.
      label: device.label,
      addedAt: new Date(device.createdAt).toISOString(),
      lastSeenAt: new Date(device.lastSeenAt).toISOString(),
    })),
  });
}
