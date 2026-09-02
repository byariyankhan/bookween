import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { MembershipSectionLabel } from "@/components/memberships/membership-parts";
import { ProviderCheckoutButton } from "@/components/membership/provider-checkout-button";
import { ScreenShell } from "@/components/ui/screen-shell";
import { UserAvatar } from "@/components/ui/user-avatar";
import { formatUsdCents } from "@/lib/currency";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";
import { auth } from "@/server/auth";
import { getMembershipOffer } from "@/server/membership-access";
import { getPaymentProvider } from "@/server/payments";

export const metadata: Metadata = {
  title: "Payment",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 08.03 Membership Payment — Reader (625:45). The last screen Bookween
// owns before the provider's own checkout opens.
//
// The frame draws no card fields, and that is the design being right: the
// provider collects the card in its own UI, which is what keeps card data
// off this system entirely. What this screen owes the reader is the order
// — who, how much now, how much after — and a plain statement of who
// holds what. The button below opens the provider overlay in place; a
// completed payment leaves for 08.04.
export default async function MembershipPaymentPage({
  params,
  searchParams,
}: PageProps<"/memberships/[code]/pay">) {
  const session = await auth.api.getSession({ headers: await headers() });
  const { code } = await params;
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/memberships/${code}/pay`)}`);
  }

  const offer = await getMembershipOffer(session.user.id, code);
  if (!offer) notFound();
  if (offer.alreadyMember) redirect(`/memberships/${code}`);

  const { next: nextParam } = await searchParams;
  const next = safeReturnPath(typeof nextParam === "string" ? nextParam : null);

  // No price or no provider: there is nothing to pay for. Back to the
  // offer screen, which states the reason in its own words rather than
  // this one growing a second empty state for the same fact.
  const price = offer.priceUsdCents;
  const provider = getPaymentProvider();
  if (price === null || !provider) {
    redirect(withReturnPath(`/memberships/${code}/join`, next));
  }

  return (
    <ScreenShell title="Payment" fallbackHref={withReturnPath(`/memberships/${code}/join`, next)}>
      <MembershipSectionLabel>Order summary</MembershipSectionLabel>
      <section className="rounded-card border border-border bg-card">
        <div className="flex items-center gap-3 p-3.5">
          <UserAvatar
            name={offer.writerName}
            image={offer.writerImage}
            className="size-10 shrink-0 text-xs"
          />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold text-text">{offer.writerName}</p>
            <p className="mt-0.5 text-[11px] text-text-muted">Monthly membership</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border px-3.5 py-3">
          <span className="text-[11px] text-text-muted">Membership</span>
          <span className="text-[15px] font-bold text-text">{formatUsdCents(price)}/month</span>
        </div>
      </section>

      <MembershipSectionLabel>Payment method</MembershipSectionLabel>
      <section className="rounded-card border border-border bg-card p-3.5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-control bg-accent/[0.12] text-[13px] font-bold text-online"
          >
            ▣
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-text">Secure checkout</p>
            <p className="mt-1 text-[11px] leading-4 text-text-muted">
              Choose the available payment method on the secure payment page. Bookween will
              confirm your membership only after payment succeeds.
            </p>
            <p className="mt-2.5 inline-flex rounded-pill border border-border px-2.5 py-1 text-[10px] text-text-muted">
              Payment method selected there
            </p>
          </div>
        </div>
      </section>

      <div className="divide-y divide-border rounded-card border border-border bg-card px-3.5">
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[11px] text-text-muted">Due now</span>
          <span className="text-[17px] font-extrabold text-text">{formatUsdCents(price)}</span>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <span className="text-[11px] text-text-muted">Then</span>
          <span className="text-[13px] font-semibold text-text">
            {formatUsdCents(price)}/month
          </span>
        </div>
        <p className="py-2.5 text-[10px] leading-4 text-text-muted">
          {/* The writer's price is tax-EXCLUSIVE (see paddle.ts): tax is
              added on the payment page according to the reader's country,
              so the number above is not always the final total. Saying so
              here beats a reader meeting a bigger number unannounced. */}
          Taxes or payment fees, if any, are shown before payment.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-card border border-accent/25 bg-accent/[0.08] p-3">
        <span aria-hidden="true" className="text-sm font-bold leading-4 text-online">
          i
        </span>
        <p className="text-[10px] leading-4 text-text-muted">
          <span className="block font-semibold text-text">
            Payment details stay with the payment provider
          </span>
          Bookween stores the membership and payment result, not your full card details.
        </p>
      </div>

      <ProviderCheckoutButton
        endpoint="/api/checkout/membership"
        payload={{ writerCode: code }}
        completed={{
          kind: "navigate",
          href: withReturnPath(`/memberships/${code}/welcome`, next),
        }}
        busyLabel="Opening…"
        className="mt-1 flex h-12 w-full items-center justify-center rounded-control bg-accent text-sm font-bold text-accent-contrast transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-accent"
      >
        Continue to secure payment
      </ProviderCheckoutButton>
      <p className="-mt-1 text-center text-[10px] text-text-muted">
        Your membership activates only after a successful payment.
      </p>
    </ScreenShell>
  );
}
