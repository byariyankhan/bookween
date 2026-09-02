// The seam between Bookween and whoever moves the money. Everything the
// app knows about a payment provider is this interface; everything else —
// hosts, signatures, payload shapes — stays inside one adapter file. The
// day a Bangladeshi rail joins Paddle, it implements this and a router
// picks per reader; nothing above this file changes.
//
// Deliberately narrow: the ledger, memberships and withdrawals are OURS
// (0059's design). A provider only ever (1) starts a checkout, (2) stops
// a subscription, (3) tells us what happened via webhooks.

export type MembershipCheckoutRequest = {
  readerId: string;
  writerId: string;
  // The price captured at click time, in US cents/month. The webhook
  // writes the membership row from this (echoed back via custom data),
  // NOT from the writer's then-current price — same rule as the schema.
  priceUsdCents: number;
  // For the line the reader sees on the provider's checkout and invoice.
  writerName: string;
};

export type MembershipCheckout = {
  // Opaque handle the client passes to the provider's checkout UI.
  transactionId: string;
  // What the client needs to boot that UI. Handed out by the server at
  // request time on purpose — a NEXT_PUBLIC_ var would be baked into the
  // Docker image at build (a pitfall this repo has already hit once).
  clientToken: string;
  environment: "sandbox" | "production";
};

export interface PaymentProvider {
  readonly name: string;
  createMembershipCheckout(request: MembershipCheckoutRequest): Promise<MembershipCheckout>;
  // A session for changing the card a subscription renews on (08.12). The
  // card itself never reaches Bookween — the provider collects it in its
  // own UI, exactly as at checkout — so this returns the same opaque
  // handle shape, and the client opens it the same way.
  //
  // Optional on the interface on purpose: a rail that has no such concept
  // (a wallet the reader manages entirely on their side) implements the
  // other two and this screen honestly says so instead of pretending.
  createPaymentMethodUpdate?(providerRef: string): Promise<MembershipCheckout>;
  // Stop future renewals at the end of the paid period. The provider keeps
  // billing history; we keep access until currentPeriodEnd. Throws when the
  // provider refuses — the caller must NOT mark anything canceled locally
  // then, or the reader keeps being charged for access we took away.
  cancelSubscription(providerRef: string): Promise<void>;
}
