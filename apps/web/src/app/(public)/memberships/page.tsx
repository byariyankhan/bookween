import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MobilePageHeader } from "@/components/layout/mobile-page-header";
import { Navbar } from "@/components/navigation/navbar";
import { CrownIcon } from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { formatUsdCents } from "@/lib/currency";
import { auth } from "@/server/auth";
import { getMembershipsForReader } from "@/server/membership-access";

export const metadata: Metadata = {
  title: "My Memberships",
  description: "The writers you support on Bookween.",
};

export const dynamic = "force-dynamic";

// "My Memberships / Writers you support" — the account popup's new row
// (Figma 04.01, 680:31).
//
// It reads the real `membership` table. Nobody can buy a membership yet —
// there is no checkout — so today every account sees the empty state. That
// is the honest shape: the alternative was a menu row pointing at nothing,
// or a page inventing writers to look populated.
export default async function MembershipsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const memberships = await getMembershipsForReader(session.user.id);

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-10 text-text">
      <div className="md:hidden">
        <MobilePageHeader title="My Memberships" fallbackHref="/" />
      </div>
      <div className="hidden md:block">
        <Navbar hideSearch />
      </div>

      <main className="px-5 pt-6 md:mx-auto md:max-w-[760px] md:px-8 md:py-16">
        <div className="hidden md:block">
          <h1 className="text-3xl font-bold text-text">My Memberships</h1>
          <p className="mt-3 text-base leading-7 text-text-muted">
            The writers you support.
          </p>
        </div>

        {memberships.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-border bg-surface p-6 text-center md:mt-10">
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
            <Link
              href="/"
              className="mt-4 inline-flex h-10 items-center rounded-pill border border-border px-5 text-sm font-semibold text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
            >
              Find writers to read
            </Link>
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-3 md:mt-10">
            {memberships.map((membership) => (
              <li
                key={membership.writerId}
                className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4"
              >
                <UserAvatar
                  name={membership.writerName}
                  image={membership.writerImage}
                  className="size-11 shrink-0 text-sm"
                />
                <div className="min-w-0 flex-1">
                  {membership.writerCode ? (
                    <Link
                      href={`/id/${membership.writerCode}`}
                      className="block truncate text-sm font-semibold text-text hover:underline focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      {membership.writerName}
                    </Link>
                  ) : (
                    <p className="truncate text-sm font-semibold text-text">
                      {membership.writerName}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs text-text-muted">
                    Member since{" "}
                    {new Date(membership.startedAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <span className="shrink-0 rounded-pill bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent-soft">
                  {formatUsdCents(membership.priceUsdCents)}/mo
                </span>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
