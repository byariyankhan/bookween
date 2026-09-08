import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { isConversationParticipant } from "@/server/messages";
import { subscribeToConversation, type ConversationEvent } from "@/server/message-events";
import { enforceRateLimit, RATE_LIMITS } from "@/server/rate-limit";

// Server-Sent Events for one conversation: a message, a typing signal or a
// read mark arrives the moment it happens instead of up to four seconds
// later on the next poll.
//
// SSE rather than WebSockets. This is one-directional — the browser already
// has ordinary POST routes for sending — and SSE is plain HTTP, so it
// carries the session cookie, passes nginx and Cloudflare unchanged, and
// reconnects on its own. A WebSocket would need all three arranged again.
//
// Two headers make it survive the path to the reader:
//   X-Accel-Buffering: no  — nginx buffers proxied responses by default,
//     which would hold events until the buffer filled. This turns it off
//     for this response alone, so no nginx change (and no infra apply) is
//     needed to ship it.
//   Cache-Control: no-transform — Cloudflare must not touch the body.
//
// And the heartbeat is not decoration: nginx closes an idle upstream read
// at 60s and Cloudflare at 100s. A comment line every 25s keeps both alive
// and doubles as the client's proof the connection is still real.
export const dynamic = "force-dynamic";

const HEARTBEAT_MS = 25_000;

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/messages/[conversationId]/stream">,
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  // Limits how often a stream may be OPENED, not how long one may stay
  // open. Reconnect loops are the abuse shape here, not listening.
  const limited = await enforceRateLimit(request, RATE_LIMITS.browse, session.user.id);
  if (limited) return limited;

  const { conversationId } = await params;
  // The same check every other message route makes, made before anything
  // is subscribed: a non-participant never reaches the channel at all.
  if (!(await isConversationParticipant(conversationId, session.user.id))) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        unsubscribe?.();
        if (heartbeat) clearInterval(heartbeat);
        try {
          controller.close();
        } catch {
          // Already closed by the runtime; nothing to do.
        }
      };

      // A listener never hears its own events. The sender already has its
      // message (the POST returns the stored row) and its own read mark and
      // typing state; echoing them back would duplicate bubbles and make
      // "Seen" light up for the person who just read their own thread.
      // Filtering here, per subscriber, is the only place that knows who is
      // listening — the channel itself is shared by both participants.
      const mine = (event: ConversationEvent) =>
        event.type === "message" ? event.senderId === session.user.id : event.userId === session.user.id;

      unsubscribe = await subscribeToConversation(conversationId, (event: ConversationEvent) => {
        if (mine(event)) return;
        send(`data: ${JSON.stringify(event)}\n\n`);
      });

      // No Redis, no live channel. Say so in the stream rather than
      // failing: the client reads this and goes back to polling, which is
      // a slower feed but not a broken one.
      if (!unsubscribe) {
        send(`data: ${JSON.stringify({ type: "unavailable" })}\n\n`);
        cleanup();
        return;
      }

      // Tells the client the channel is live, so it can stop polling.
      send(`retry: 3000\ndata: ${JSON.stringify({ type: "ready" })}\n\n`);
      heartbeat = setInterval(() => send(`: keep-alive\n\n`), HEARTBEAT_MS);
      request.signal.addEventListener("abort", cleanup);
      if (request.signal.aborted) cleanup();
    },
    cancel() {
      unsubscribe?.();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
