import { createHmac, timingSafeEqual } from "node:crypto";
import type {
  MembershipCheckout,
  MembershipCheckoutRequest,
  PaymentProvider,
} from "@/server/payments/provider";

// Paddle (Merchant of Record) — the one file that knows Paddle's hosts,
// auth, payload shapes and signature scheme. Plain fetch against their
// REST API rather than their SDK: three endpoints do not justify a
// dependency, and every request this file makes is visible in it.
//
// Model note, matching the founder's legal framing: Bookween is the sole
// seller. A membership is sold as a NON-CATALOG recurring item created
// per transaction — writer prices are dynamic, so there is nothing to
// pre-register in Paddle's catalog, and the writer never appears as a
// merchant anywhere.

const API_HOSTS = {
  sandbox: "https://sandbox-api.paddle.com",
  production: "https://api.paddle.com",
} as const;

export type PaddleEnvironment = keyof typeof API_HOSTS;

export type PaddleConfig = {
  environment: PaddleEnvironment;
  apiKey: string;
  clientToken: string;
  webhookSecret: string;
};

// What a membership checkout/webhook carries through Paddle and back.
// Written by our checkout route, read back by the webhook handler — the
// only contract the two share.
export type MembershipCustomData = {
  kind: "membership";
  readerId: string;
  writerId: string;
  priceUsdCents: number;
};

export function readPaddleConfig(
  env: Record<string, string | undefined> = process.env,
): PaddleConfig | null {
  const environment = env.PADDLE_ENV;
  if (environment !== "sandbox" && environment !== "production") return null;
  const apiKey = env.PADDLE_API_KEY;
  const clientToken = env.PADDLE_CLIENT_TOKEN;
  const webhookSecret = env.PADDLE_WEBHOOK_SECRET;
  if (!apiKey || !clientToken || !webhookSecret) return null;
  return { environment, apiKey, clientToken, webhookSecret };
}

async function paddleRequest<T>(
  config: PaddleConfig,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${API_HOSTS[config.environment]}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    // Paddle error bodies name the field that was wrong — worth having in
    // the server log, never shown to a reader.
    const detail = await response.text().catch(() => "");
    throw new Error(`Paddle ${method} ${path} failed (${response.status}): ${detail}`);
  }
  return (await response.json()) as T;
}

export class PaddleProvider implements PaymentProvider {
  readonly name = "paddle";

  constructor(private readonly config: PaddleConfig) {}

  async createMembershipCheckout(
    request: MembershipCheckoutRequest,
  ): Promise<MembershipCheckout> {
    const customData: MembershipCustomData = {
      kind: "membership",
      readerId: request.readerId,
      writerId: request.writerId,
      priceUsdCents: request.priceUsdCents,
    };

    const created = await paddleRequest<{ data: { id: string } }>(
      this.config,
      "POST",
      "/transactions",
      {
        items: [
          {
            quantity: 1,
            price: {
              name: "Monthly membership",
              description: `Membership — ${request.writerName} on Bookween`,
              billing_cycle: { interval: "month", frequency: 1 },
              // The writer's price is tax-EXCLUSIVE: the buyer pays price +
              // their country's VAT on top. Without this, Paddle's default
              // carved VAT out of the writer's price — the writer's 80% is
              // computed on the full price, so the platform's 20% was
              // absorbing the entire tax (seen live: $20 became $17.39 net
              // while the writer was still owed $16).
              tax_mode: "external",
              unit_price: {
                amount: String(request.priceUsdCents),
                currency_code: "USD",
              },
              product: {
                name: `Membership — ${request.writerName}`,
                tax_category: "standard",
              },
            },
          },
        ],
        custom_data: customData,
      },
    );

    return {
      transactionId: created.data.id,
      clientToken: this.config.clientToken,
      environment: this.config.environment,
    };
  }

  // Paddle returns a transaction whose sole purpose is re-collecting a
  // payment method; opened with Paddle.js exactly like a checkout, and on
  // success Paddle moves the subscription onto the new card itself. We
  // store nothing about the card either way — the row this updates is the
  // subscription id we already hold.
  async createPaymentMethodUpdate(providerRef: string): Promise<MembershipCheckout> {
    const created = await paddleRequest<{ data: { id: string } }>(
      this.config,
      "GET",
      `/subscriptions/${providerRef}/update-payment-method-transaction`,
    );
    return {
      transactionId: created.data.id,
      clientToken: this.config.clientToken,
      environment: this.config.environment,
    };
  }

  async cancelSubscription(providerRef: string): Promise<void> {
    await paddleRequest(this.config, "POST", `/subscriptions/${providerRef}/cancel`, {
      // End of the paid period, never immediately: the reader paid for the
      // month and keeps it. Matches cancelMembership's access rule.
      effective_from: "next_billing_period",
    });
  }
}

// ---------------------------------------------------------------------------
// Webhook signature (Paddle-Signature: "ts=<unix>;h1=<hex hmac>").
// Signed payload is `${ts}:${rawBody}` with the endpoint's secret key,
// HMAC-SHA256. Exported standalone so it is testable without a provider.
// ---------------------------------------------------------------------------

// Redeliveries older than this are refused outright; genuine retries from
// Paddle re-sign with a fresh timestamp, so only replays are lost.
const SIGNATURE_MAX_AGE_SECONDS = 5 * 60;

export function verifyPaddleSignature({
  rawBody,
  signatureHeader,
  secret,
  nowMs = Date.now(),
}: {
  rawBody: string;
  signatureHeader: string | null;
  secret: string;
  nowMs?: number;
}): boolean {
  if (!signatureHeader) return false;

  // "ts=1671552777;h1=abc123" — h1 may repeat during a secret rotation;
  // any one matching is a pass.
  const parts = new Map<string, string[]>();
  for (const piece of signatureHeader.split(";")) {
    const eq = piece.indexOf("=");
    if (eq <= 0) continue;
    const key = piece.slice(0, eq).trim();
    const value = piece.slice(eq + 1).trim();
    const list = parts.get(key) ?? [];
    list.push(value);
    parts.set(key, list);
  }

  const ts = parts.get("ts")?.[0];
  const hashes = parts.get("h1") ?? [];
  if (!ts || hashes.length === 0) return false;

  const tsSeconds = Number(ts);
  if (!Number.isFinite(tsSeconds)) return false;
  if (Math.abs(nowMs / 1000 - tsSeconds) > SIGNATURE_MAX_AGE_SECONDS) return false;

  const expected = createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest();

  return hashes.some((candidate) => {
    const provided = Buffer.from(candidate, "hex");
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  });
}
