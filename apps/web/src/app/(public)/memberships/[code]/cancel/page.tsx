import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { CancelMembership } from "@/components/memberships/cancel-membership";
import { ScreenShell } from "@/components/ui/screen-shell";
import { formatMembershipFullDate } from "@/lib/memberships";
import { auth } from "@/server/auth";
import { getMembershipForReaderByWriterCode } from "@/server/membership-access";

export const metadata: Metadata = {
  title: "Cancel Membership",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 08.11 Cancel Membership Confirmation (664:2).
export default async function CancelMembershipPage({
  params,
}: PageProps<"/memberships/[code]/cancel">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/login");
  }

  const { code } = await params;
  const membership = await getMembershipForReaderByWriterCode(session.user.id, code);
  // An already-cancelled membership has nothing to confirm; it goes back to
  // the screen that says so rather than offering the action a second time.
  if (!membership) notFound();
  if (membership.status !== "active") redirect(`/memberships/${code}`);

  return (
    <ScreenShell
      title="Cancel Membership"
      subtitle="Your access will continue until the end of the paid period."
      fallbackHref={`/memberships/${code}`}
    >
      <CancelMembership
        membershipId={membership.id}
        writerName={membership.writerName}
        writerCode={code}
        priceUsdCents={membership.priceUsdCents}
        accessUntil={
          membership.currentPeriodEnd
            ? formatMembershipFullDate(membership.currentPeriodEnd)
            : null
        }
      />
    </ScreenShell>
  );
}
