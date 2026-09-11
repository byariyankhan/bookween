import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { getMessagesForConversation, sendMessageToConversation } from "@/server/messages";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  // The poll fires every few seconds; the limit is generous but real.
  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session.user.id);
  if (limited) return limited;
  const { conversationId } = await params;
  // ?after={messageId}: only what arrived since (the poll).
  // ?before={messageId}: the page older than that ("Load earlier").
  // Neither: the newest page (opening the chat). See getMessagesForConversation.
  const url = new URL(request.url);
  const after = url.searchParams.get("after") ?? undefined;
  const before = url.searchParams.get("before") ?? undefined;
  // ?deviceId: which device is asking (0075). Its own envelope is joined in, so
  // a thread arrives ready to open rather than needing a request per message.
  const deviceId = url.searchParams.get("deviceId");
  // ?formerDeviceId: the name this browser used to answer to, for one just
  // moved off the shared `legacy`. Envelopes written under the old name were
  // sealed to the same key and still open, so they are asked for too.
  const formerDeviceId = url.searchParams.get("formerDeviceId");
  const page = await getMessagesForConversation(
    conversationId,
    session.user.id,
    { after, before: after ? undefined : before },
    deviceId,
    formerDeviceId,
  );
  if (page === null) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }
  return NextResponse.json(page);
}

// A device id is minted by the device and never by us, so it is bounded rather
// than parsed. The same rule as /api/messages/keys, and "legacy" passes on
// purpose: it is the id 0075 backfilled onto the rows that already existed.
function isDeviceId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{4,64}$/.test(value);
}

/**
 * The wrapped content keys the sender's browser produced.
 *
 * Bounded on both counts. A device list is small — both participants together
 * — so a body claiming hundreds of envelopes is not a real send, and a wrapped
 * key is a fixed-size AES key packed with its IV, so a megabyte of base64 is
 * not one either. Malformed entries are dropped rather than rejecting the whole
 * message: a device that cannot be wrapped for simply does not receive it,
 * which is the same state as a device that joined later.
 */
const MAX_ENVELOPES = 64;
const MAX_WRAPPED_KEY_LENGTH = 512;

function readEnvelopes(value: unknown): Array<{ deviceId: string; wrappedKey: string }> {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const envelopes: Array<{ deviceId: string; wrappedKey: string }> = [];
  for (const entry of value.slice(0, MAX_ENVELOPES)) {
    if (typeof entry !== "object" || entry === null) continue;
    const { deviceId, wrappedKey } = entry as { deviceId?: unknown; wrappedKey?: unknown };
    if (!isDeviceId(deviceId)) continue;
    if (typeof wrappedKey !== "string" || !wrappedKey || wrappedKey.length > MAX_WRAPPED_KEY_LENGTH) continue;
    // The envelope table is keyed by (messageId, deviceId), so a duplicate in
    // the body would fail the insert and lose the whole message.
    if (seen.has(deviceId)) continue;
    seen.add(deviceId);
    envelopes.push({ deviceId, wrappedKey });
  }
  return envelopes;
}

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const limited = await enforceRateLimit(request, RATE_LIMITS.message, session.user.id);
  if (limited) return limited;
  const { conversationId } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    text?: unknown;
    encrypted?: unknown;
    senderDeviceId?: unknown;
    envelopes?: unknown;
  };
  // Ciphertext is base64 and must not be trimmed into a different value;
  // plain text is trimmed as before. Both are rejected when empty.
  const encrypted = body.encrypted === true;
  const raw = typeof body?.text === "string" ? body.text : "";
  const text = encrypted ? raw : raw.trim();
  if (!text) {
    return NextResponse.json({ error: "Message text is required" }, { status: 400 });
  }
  const message = await sendMessageToConversation(
    conversationId,
    session.user.id,
    text,
    encrypted,
    {
      senderDeviceId: isDeviceId(body.senderDeviceId) ? body.senderDeviceId : null,
      envelopes: readEnvelopes(body.envelopes),
    },
  );
  if (message === null) {
    return NextResponse.json({ error: "Couldn't send message" }, { status: 400 });
  }
  return NextResponse.json({ message });
}

// Delete a conversation — participant-scoped. A 1:1 conversation belongs
// equally to both, so this removes it (and its messages) for everyone. A
// non-participant deletes nothing (the participant check makes the whole
// thing a no-op that can't touch a conversation the caller isn't in).
export async function DELETE(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const { conversationId } = await params;

  const participant = await db
    .selectFrom("conversationParticipant")
    .select("userId")
    .where("conversationId", "=", conversationId)
    .where("userId", "=", session.user.id)
    .executeTakeFirst();
  if (!participant) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  await db.transaction().execute(async (trx) => {
    await trx.deleteFrom("message").where("conversationId", "=", conversationId).execute();
    await trx
      .deleteFrom("conversationParticipant")
      .where("conversationId", "=", conversationId)
      .execute();
    await trx.deleteFrom("conversation").where("id", "=", conversationId).execute();
  });

  return NextResponse.json({ deleted: true });
}
