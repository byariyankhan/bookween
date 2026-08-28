import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MobilePageHeader } from "@/components/layout/mobile-page-header";
import {
  MembershipNote,
  MembershipSectionLabel,
  MembershipStat,
} from "@/components/memberships/membership-parts";
import { MembershipList } from "@/components/memberships/membership-list";
import { Navbar } from "@/components/navigation/navbar";
import { CrownIcon } from "@/components/ui/icons";
import { formatUsdCents } from "@/lib/currency";
import {
  formatMembershipDay,
  membershipRowMeta,
  monthlyTotalUsdCents,
  nextRenewal,
} from "@/lib/memberships";
import { auth } from "@/server/auth";
import { getMembershipsForReader } from "@/server/membership-access";

export const metadata: Metadata = {
  title: "My Memberships",
  description: "The writers you support on Bookween.",
};

export const dynamic = "force-dynamic";

// 08.01 My Memberships — Reader (631:2). Three stats, the list, an info
// note, and a way back out to find more writers.
//
// It reads the real `membership` table. Nobody can buy a membership yet —
// there is no payment provider, so there is no checkout — which means every
// account sees the empty state today. That is the honest shape: the
// alternative was a menu row pointing at nothing, or a page inventing
// writers to look populated.
export default async function MembershipsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const memberships = await getMembershipsForReader(session.user.id);
  const activeCount = memberships.filter((membership) => membership.status === "active").length;
  const renewal = nextRenewal(memberships);

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 text-text">
      <div className="md:hidden">
        <MobilePageHeader title="My Memberships" fallbackHref="/" />
      </div>
      <div className="hidden md:block">
        <Navbar hideSearch />
      </div>

      <main className="px-4 pt-5 md:mx-auto md:max-w-[560px] md:px-8 md:py-14">
        <div className="hidden md:block">
          <h1 className="text-3xl font-bold text-text">My Memberships</h1>
        </div>
        <p className="text-[13px] text-text-muted md:mt-3">Writers you currently support</p>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <MembershipStat label="Active" value={String(activeCount)} />
          <MembershipStat
            label="Monthly total"
            value={`${formatUsdCents(monthlyTotalUsdCents(memberships))}/mo`}
          />
          {/* An em dash, not a guessed date: with no billing periods yet
              there is nothing that renews, and a plausible-looking day here
              would be the one number on this screen nobody could check. */}
          <MembershipStat
            label="Next renewal"
            value={renewal ? formatMembershipDay(renewal) : "—"}
          />
        </div>

        {memberships.length === 0 ? (
          <div className="mt-6 rounded-card border border-border bg-card p-6 text-center">
            <CrownIcon className="mx-auto size-6 text-text-muted" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-text">
              You aren&apos;t supporting any writers yet
            </p>
            {/* Says the real reason rather than "check back soon": paid
                memberships have no checkout yet, and a writer's price is
                already visible on their profile. */}
            <p className="mt-1.5 text-[13px] leading-5 text-text-muted">
              Memberships aren&apos;t open yet. When they are, a writer you join will show up
              here with what you pay each month.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-6">
              <MembershipSectionLabel>Your memberships</MembershipSectionLabel>
            </div>
            <MembershipList
              emptyMessage="Nothing here under that filter."
              items={memberships.map((membership) => ({
                id: membership.id,
                href: membership.writerCode ? `/memberships/${membership.writerCode}` : null,
                name: membership.writerName,
                image: membership.writerImage,
                badgeSlug: membership.writerBadgeSlug,
                priceUsdCents: membership.priceUsdCents,
                meta: membershipRowMeta(membership),
                status: membership.status,
              }))}
            />

            <div className="mt-4">
              <MembershipNote
                title="Manage each membership separately"
                body="Open a writer to see when it renews, what you pay, and to cancel that membership on its own."
              />
            </div>
          </>
        )}

        <Link
          href="/"
          className="mt-5 flex h-12 w-full items-center justify-center rounded-control bg-accent text-[13px] font-bold text-accent-contrast transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent"
        >
          Explore more writers
        </Link>
        <p className="mt-3 text-center text-[10px] text-text-muted">
          Each writer sets their own membership price.
        </p>
      </main>
    </div>
  );
}
