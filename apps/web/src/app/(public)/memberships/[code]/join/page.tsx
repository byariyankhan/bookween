import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { MembershipSectionLabel } from "@/components/memberships/membership-parts";
import { ScreenShell } from "@/components/ui/screen-shell";
import { UserAvatar } from "@/components/ui/user-avatar";
import { WriterBadge } from "@/components/verification/writer-badge";
import { formatUsdCents } from "@/lib/currency";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";
import { auth } from "@/server/auth";
import { getMembershipOffer } from "@/server/membership-access";
import { getPaymentProvider } from "@/server/payments";

export const metadata: Metadata = {
  title: "Membership",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 08.02 Membership Checkout — Reader (625:2). The OFFER: who is being
// supported, at what price, on what terms — before any payment UI opens.
//
// It exists because the provider's own checkout can only show a line item
// and a total. What a membership actually buys, that the price is the
// writer's own and the same for every member, and that cancelling keeps
// the paid period, are Bookween's to say, and the reader should read them
// before a card field appears rather than after.
export default async function MembershipCheckoutPage({
  params,
  searchParams,
}: PageProps<"/memberships/[code]/join">) {
  const session = await auth.api.getSession({ headers: await headers() });
  const { code } = await params;
  if (!session) {
    // Back to this exact offer after signing in — a reader who pressed
    // Join should not have to find the writer again.
    redirect(`/login?next=${encodeURIComponent(`/memberships/${code}/join`)}`);
  }

  const offer = await getMembershipOffer(session.user.id, code);
  if (!offer) notFound();

  // Already supporting this writer: Manage is the screen they want, not a
  // second subscription for the same thing.
  if (offer.alreadyMember) redirect(`/memberships/${code}`);

  const { next: nextParam } = await searchParams;
  const next = safeReturnPath(typeof nextParam === "string" ? nextParam : null);
  const backHref = next ?? (offer.writerCode ? `/id/${offer.writerCode}` : "/");

  const provider = getPaymentProvider();
  const price = offer.priceUsdCents;

  return (
    <ScreenShell title="Membership" fallbackHref={backHref}>
      <MembershipSectionLabel>Support this writer</MembershipSectionLabel>
      <section className="flex items-start gap-3 rounded-card border border-border bg-card p-3.5">
        <UserAvatar
          name={offer.writerName}
          image={offer.writerImage}
          className="size-12 shrink-0 text-[13px]"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Link
              href={`/id/${offer.writerCode}`}
              className="truncate text-[15px] font-bold text-text hover:underline focus-visible:ring-2 focus-visible:ring-accent"
            >
              {offer.writerName}
            </Link>
            <WriterBadge slug={offer.writerBadgeSlug} className="size-3.5 shrink-0" />
          </div>
          {/* Only a writer with a real approved category gets the line —
              the frame prints it flat, but a credential nobody granted is
              not ours to print. */}
          {offer.writerBadgeSlug && (
            <p className="mt-1 text-[10px] font-semibold text-online">Verified publisher</p>
          )}
          <p className="mt-1.5 text-[11px] leading-4 text-text-muted">
            Members support this writer through a monthly membership.
          </p>
        </div>
      </section>

      {price === null ? (
        <div className="rounded-card border border-border bg-card p-3.5">
          <p className="text-[13px] font-semibold text-text">
            {offer.writerName} hasn&apos;t opened memberships
          </p>
          <p className="mt-1 text-[11px] leading-4 text-text-muted">
            There is nothing to join yet. Their public articles are free to read.
          </p>
        </div>
      ) : (
        <>
          <section className="rounded-card border border-border bg-card p-4">
            <p className="text-[28px] font-extrabold leading-none text-text">
              {formatUsdCents(price)}
              <span className="text-[15px] font-bold">/month</span>
            </p>
            <p className="mt-2 text-[11px] text-text-muted">
              Set by the writer · the same price for every member
            </p>
          </section>

          <MembershipSectionLabel>What you get</MembershipSectionLabel>
          <ul className="flex flex-col gap-2">
            {[
              {
                icon: "▣",
                title: "Members-only articles",
                body: "Read articles published for members.",
              },
              {
                icon: "♥",
                title: "Support the writer directly",
                body: "Your membership contributes to the writer's earnings.",
              },
              {
                icon: "↻",
                title: "Monthly membership",
                body: "Renews monthly until you cancel.",
              },
            ].map((item) => (
              <li
                key={item.title}
                className="flex items-start gap-3 rounded-card border border-border bg-card p-3.5"
              >
                <span
                  aria-hidden="true"
                  className="flex size-7 shrink-0 items-center justify-center rounded-control bg-accent/[0.12] text-[13px] font-bold text-online"
                >
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold text-text">{item.title}</span>
                  <span className="mt-0.5 block text-[10px] leading-4 text-text-muted">
                    {item.body}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-1 divide-y divide-border rounded-card border border-border bg-card px-3.5">
            <div className="flex items-center justify-between gap-3 py-3">
              <span className="text-[11px] text-text-muted">Membership</span>
              <span className="text-[15px] font-bold text-text">
                {formatUsdCents(price)}/month
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <span className="text-[11px] text-text-muted">Billing</span>
              <span className="text-[11px] font-semibold text-text">Monthly · auto-renew</span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-card border border-accent/25 bg-accent/[0.08] p-3">
            <span aria-hidden="true" className="text-sm font-bold leading-4 text-online">
              i
            </span>
            <p className="text-[10px] leading-4 text-text-muted">
              Cancel anytime. Access continues through your paid period.
            </p>
          </div>

          {provider ? (
            <Link
              href={withReturnPath(`/memberships/${code}/pay`, next)}
              className="mt-1 flex h-12 items-center justify-center rounded-control bg-accent text-sm font-bold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
            >
              Continue to payment
            </Link>
          ) : (
            // No provider configured — the same honest disabled state every
            // other Join surface falls back to, rather than a button that
            // leads to a payment screen that cannot open one.
            <div className="mt-1">
              <button
                type="button"
                disabled
                className="flex h-12 w-full items-center justify-center rounded-control bg-accent text-sm font-bold text-accent-contrast opacity-60"
              >
                Continue to payment
              </button>
              <p className="mt-1.5 text-center text-[10px] text-text-muted">
                Memberships aren&apos;t open yet.
              </p>
            </div>
          )}
        </>
      )}
    </ScreenShell>
  );
}
