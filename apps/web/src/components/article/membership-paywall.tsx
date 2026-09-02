import Link from "next/link";
import { LockIcon } from "@/components/ui/icons";
import { formatUsdCents } from "@/lib/earnings";
import { withReturnPath } from "@/lib/return-path";

// The card that ends a locked article (Figma 633:304), sitting under a fade
// so the teaser reads as text that continues rather than text that stopped.
//
// It replaces two things at once: a separate locked-article SCREEN reached
// only through ?src=profile, and a popup that appeared five seconds into
// reading. Both were wrong in the same way — whether a reader hit the wall
// depended on which link they followed, and one of them let the article be
// read for five seconds first.
//
// Join is real when a payment provider is configured (checkoutAvailable).
// It opens 08.02 Membership Checkout rather than a payment overlay in
// place: the reader reads the offer — price, what it buys, cancel terms —
// on a screen Bookween owns, and the provider's UI opens one step later.
// `returnPath` is carried through so the success screen can send them back
// to the article they were reading. Without a provider the button stays
// the honest disabled state this card shipped with.
export function MembershipPaywall({
  writerName,
  writerHref,
  writerCode,
  priceUsdCents,
  checkoutAvailable,
  returnPath,
}: {
  writerName: string;
  writerHref: string | null;
  // The profile code checkout is keyed on; null only for a writer whose
  // profile row is somehow gone, which also disables Join.
  writerCode: string | null;
  // null when the writer has membership switched off. The article is still
  // locked — visibility is the writer's choice and does not depend on a
  // price existing — but there is nothing to offer, so the card says so.
  priceUsdCents: number | null;
  checkoutAvailable: boolean;
  // Where to send the reader after they join — the article they are
  // standing in. Carried through the flow so success returns them here.
  returnPath: string;
}) {
  return (
    <aside className="mt-6 rounded-card border border-border bg-canvas px-4 py-4">
      <div className="flex gap-3">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent-bright"
        >
          <LockIcon className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold leading-5 text-text">
            This article is for members
          </h2>
          <p className="mt-1 text-xs leading-[17px] text-text-muted">
            {priceUsdCents === null
              ? `${writerName} has not opened memberships yet, so this article stays with their members.`
              : `Join ${writerName}'s membership to continue reading and unlock all member-only articles from this writer.`}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          {priceUsdCents !== null && (
            <>
              <p className="text-[18px] font-extrabold leading-6 text-text">
                {formatUsdCents(priceUsdCents)}/month
              </p>
              <p className="mt-0.5 text-[11px] text-text-muted">Cancel anytime</p>
            </>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          {priceUsdCents !== null &&
            (checkoutAvailable && writerCode ? (
              <Link
                href={withReturnPath(`/memberships/${writerCode}/join`, returnPath)}
                className="flex h-[38px] items-center rounded-pill bg-accent px-6 text-sm font-bold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
              >
                Join membership
              </Link>
            ) : (
              <>
                {/* Deliberately not a link. Memberships cannot be bought yet,
                    and a button that navigates somewhere apologetic is worse
                    than one that states the situation where the reader is. */}
                <button
                  type="button"
                  disabled
                  className="h-[38px] rounded-pill bg-accent px-6 text-sm font-bold text-accent-contrast opacity-60"
                >
                  Join membership
                </button>
                <p className="text-[11px] text-text-muted">Memberships open soon</p>
              </>
            ))}
          {writerHref && (
            <Link
              href={writerHref}
              className="text-[12px] font-semibold text-accent-bright hover:underline"
            >
              View writer profile
            </Link>
          )}
        </div>
      </div>
    </aside>
  );
}
