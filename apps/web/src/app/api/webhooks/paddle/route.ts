import { NextResponse } from "next/server";
import { readPaddleConfig, verifyPaddleSignature } from "@/server/payments/paddle";
import { recordAndProcessPaddleEvent } from "@/server/payments/membership-webhook";

// Paddle's webhook inbox. Deliberately session-less (it is Paddle calling,
// not a browser) — listed in PUBLIC_API_ROUTES with that reason; what
// gates it instead is the HMAC signature over the raw body, verified
// against the endpoint secret before the payload is even parsed.
//
// Response contract, which is Paddle's retry contract: 2xx = delivered
// (including "seen this before"), 401 = not yours, 5xx = try again later.

export async function POST(request: Request) {
  const config = readPaddleConfig();
  if (!config) {
    // No provider configured — this endpoint does not exist yet.
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const rawBody = await request.text();
  const genuine = verifyPaddleSignature({
    rawBody,
    signatureHeader: request.headers.get("paddle-signature"),
    secret: config.webhookSecret,
  });
  if (!genuine) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const outcome = await recordAndProcessPaddleEvent(rawBody);
    return NextResponse.json({ ok: true, outcome });
  } catch (error) {
    console.error("paddle webhook processing failed:", error);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
