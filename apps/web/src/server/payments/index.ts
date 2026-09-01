import { PaddleProvider, readPaddleConfig } from "@/server/payments/paddle";
import type { PaymentProvider } from "@/server/payments/provider";

// Provider resolution. Null when no provider is configured — and every
// caller must treat null as "memberships cannot be bought", which is
// exactly the state the UI already renders ("Memberships open soon").
// Configuration is entirely env-driven, so sandbox → production is an env
// change on the VPS, not a deploy.

let cached: PaymentProvider | null | undefined;

export function getPaymentProvider(): PaymentProvider | null {
  if (cached !== undefined) return cached;
  const config = readPaddleConfig();
  cached = config ? new PaddleProvider(config) : null;
  return cached;
}

// For server components deciding whether Join is a real button today.
export function isCheckoutConfigured(): boolean {
  return getPaymentProvider() !== null;
}
