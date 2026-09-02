import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ProviderCheckoutButton } from "@/components/membership/provider-checkout-button";
import { ScreenShell } from "@/components/ui/screen-shell";
import { auth } from "@/server/auth";
import { getMembershipForReaderByWriterCode } from "@/server/membership-access";
import { getPaymentProvider } from "@/server/payments";

export const metadata: Metadata = {
  title: "Payment Method",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 08.12 Update Payment Method — Reader (664:71).
//
// There is no card on this screen and there never will be: the provider
// collects it in its own UI, which is exactly what keeps card data out of
// Bookween. So this page is a statement of what is about to happen and one
// button that opens that UI — which is also all the frame draws.
//
// Deliberately shows no "•••• 4242": we do not store the card, and asking
// the provider for it on every page load would put a network call in front
// of a screen whose only job is to open a different screen.
export default async function PaymentMethodPage({
  params,
}: PageProps<"/memberships/[code]/payment-method">) {
  const session = await auth.api.getSession({ headers: await headers() });
  const { code } = await params;
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/memberships/${code}/payment-method`)}`);
  }

  const membership = await getMembershipForReaderByWriterCode(session.user.id, code);
  if (!membership) notFound();

  const provider = getPaymentProvider();
  const canUpdate =
    Boolean(membership.providerRef) &&
    provider?.name === membership.provider &&
    typeof provider?.createPaymentMethodUpdate === "function";

  return (
    <ScreenShell title="Payment Method" fallbackHref={`/memberships/${code}`}>
      <p className="-mt-1 text-[11px] leading-4 text-text-muted">
        Update the method used for future renewals of your membership with{" "}
        {membership.writerName}.
      </p>

      <div className="flex items-start gap-2.5 rounded-card border border-accent/25 bg-accent/[0.08] p-3">
        <span aria-hidden="true" className="text-sm font-bold leading-4 text-online">
          i
        </span>
        <p className="text-[10px] leading-4 text-text-muted">
          <span className="block font-semibold text-text">Secure checkout</span>
          Bookween stores the payment result and provider reference, not your full card details.
        </p>
      </div>

      {canUpdate ? (
        <ProviderCheckoutButton
          endpoint="/api/checkout/payment-method"
          payload={{ membershipId: membership.id }}
          // Nothing navigates: the card changed, the membership did not.
          // Refreshing lets any provider-driven change land on this page.
          completed={{
            kind: "refresh",
            settlingLabel: "Saving your new payment method…",
            settledMessage: "Saved. Future renewals will use the new method.",
          }}
          busyLabel="Opening…"
          className="mt-1 flex h-12 w-full items-center justify-center rounded-control bg-accent text-sm font-bold text-accent-contrast transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Update payment method
        </ProviderCheckoutButton>
      ) : (
        // Either this membership is not provider-billed, or the configured
        // provider has no such concept. Both are stated rather than shipped
        // as a button that cannot work.
        <div className="rounded-card border border-border bg-card p-3.5">
          <p className="text-[13px] font-semibold text-text">
            No payment method to update
          </p>
          <p className="mt-1 text-[11px] leading-4 text-text-muted">
            {membership.providerRef
              ? "The payment provider manages this on its own side — use the link in your receipt email."
              : "This membership isn't billed through a payment provider."}
          </p>
        </div>
      )}
    </ScreenShell>
  );
}
