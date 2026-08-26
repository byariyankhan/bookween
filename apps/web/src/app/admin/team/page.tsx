import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { TeamManager } from "@/components/admin/team-manager";
import { formatShortDate } from "@/lib/feed-format";
import { requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db/client";

export const metadata: Metadata = {
  title: "Team & Access",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// Team & Access — the long-flagged "future separate screen" that manages
// dashboard admins (adminUser). Until now the only way to add a second
// admin was SQL on the VPS: the one-time setup form is claimed forever
// after the first account. Dashboard identities are completely separate
// from bookween.com accounts (0052) — nothing on this screen reads or
// writes any site user.
//
// Add = create an account with a temporary password and no authenticator;
// the new person's first sign-in runs the existing mandatory-2FA
// enrollment (their own QR, their own recovery codes — see the team API
// route's comment). Remove = sessions + recovery codes + account gone in
// one transaction. Both are step-up gated; you can never remove yourself,
// which also means the last admin can never be removed.
export default async function AdminTeamPage() {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const rows = await db
    .selectFrom("adminUser")
    .select(["id", "email", "createdAt", "totpSecret"])
    .orderBy("createdAt", "asc")
    .execute();

  const members = rows.map((row) => ({
    id: row.id,
    email: row.email,
    createdAt: formatShortDate(new Date(row.createdAt)),
    enrolled: row.totpSecret !== null,
    isSelf: row.id === admin.adminId,
  }));

  return (
    <>
      <AdminPageHeader title="Team & Access" />
      <div className="flex max-w-[860px] flex-col gap-6 p-8">
        <p className="text-[13px] leading-5 text-text-muted">
          Dashboard admins are their own accounts — completely separate from bookween.com. Every
          admin signs in with their own password and their own authenticator app; two-factor is
          mandatory and enrolls at first sign-in. Adding or removing an admin requires you to
          re-prove your own password and a second factor.
        </p>

        <TeamManager members={members} />

        <p className="text-xs text-text-muted">
          A new admin&apos;s temporary password should be shared over a secure channel and changed
          by them in Settings after first sign-in. &ldquo;Awaiting first sign-in&rdquo; means the
          account exists but hasn&apos;t enrolled an authenticator yet — it cannot reach the
          dashboard until it does.
        </p>
      </div>
    </>
  );
}
