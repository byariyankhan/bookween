import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { SecuritySettings } from "@/components/admin/security-settings";
import { MAX_TITLE_LENGTH, MIN_TITLE_LENGTH } from "@/lib/article-title";
import { BDT_PER_USD } from "@/lib/currency";
import { formatUsdCents } from "@/lib/earnings";
import { MIN_WITHDRAWAL_USD_CENTS, PAYOUT_WINDOW_LABEL } from "@/server/earnings";
import { LANGUAGES } from "@/lib/languages";
import { countUnusedRecoveryCodes, requireAdminPage } from "@/server/admin-auth";
import { db } from "@/server/db/client";

export const metadata: Metadata = { title: "Settings", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Settings (Figma 478:395). The frame draws editable platform toggles —
// maintenance mode, AI moderation, SMTP hosts, payout cycles — none of
// which exist as stored configuration: those values live in code and env,
// and pretending a toggle changes them would be a lie. So this screen is
// split honestly: the Account Security card is fully real (change
// password / change authenticator / regenerate recovery codes — the
// break-glass work the dashboard genuinely needed), and the other cards
// display the platform's REAL current configuration read-only, saying
// where each value actually lives.
export default async function AdminSettingsPage() {
  const admin = await requireAdminPage();
  if (!admin.ok) notFound();

  const [recoveryCodesLeft, categoryCount] = await Promise.all([
    countUnusedRecoveryCodes(admin.adminId),
    db
      .selectFrom("verificationCategory")
      .select(({ fn }) => fn.countAll<string>().as("count"))
      .where("isActive", "=", true)
      .executeTakeFirst()
      .then((row) => Number(row?.count ?? 0)),
  ]);

  return (
    <>
      <AdminPageHeader title="Settings" />
      <div className="grid gap-6 p-8 xl:grid-cols-2">
        <div className="flex flex-col gap-6">
          <SecuritySettings email={admin.email} recoveryCodesLeft={recoveryCodesLeft} />

          <FactsCard
            title="Platform"
            facts={[
              { label: "Site name", value: "Bookween" },
              { label: "Domains", value: "bookween.com · dashboard.bookween.com" },
              {
                label: "Languages",
                value: `${LANGUAGES.length} supported — Bengali and English first`,
              },
              { label: "Maintenance mode", value: "Not built", muted: true },
            ]}
            note="Code-level configuration — changing these is a deploy, not a toggle."
          />

          <FactsCard
            title="Email & Notifications"
            facts={[
              { label: "Email delivery", value: "Resend (API key in server env)" },
              { label: "Admin email alerts", value: "Not built", muted: true },
            ]}
            note="Alerts on new applications/reports would be a real feature to build, not a switch to flip."
          />
        </div>

        <div className="flex flex-col gap-6">
          <FactsCard
            title="Content Rules"
            facts={[
              {
                label: "Article title",
                value: `${MIN_TITLE_LENGTH}–${MAX_TITLE_LENGTH} characters, enforced at publish`,
              },
              { label: "Language", value: "Required on every publish" },
              {
                label: "Categories",
                value: `${categoryCount} active verification categories`,
                href: "/admin/verification/categories",
              },
              { label: "AI auto-moderation", value: "Not built — reports are human-reviewed", muted: true },
            ]}
            note="Enforced server-side in the publish route; the numbers live in lib/article-title.ts."
          />

          <FactsCard
            title="Monetization Rules"
            facts={[
              {
                label: "Eligibility",
                value: "Verified Publisher — no follower or view threshold",
              },
              {
                label: "Earning",
                value: "Memberships (writer sets the price) and Bookween Rewards",
              },
              {
                label: "Rewards",
                value: "Judged per run in Payouts & Rewards; no published formula",
              },
              { label: "Minimum withdrawal", value: formatUsdCents(MIN_WITHDRAWAL_USD_CENTS) },
              { label: "Payout window", value: PAYOUT_WINDOW_LABEL },
              { label: "bKash reference rate", value: `৳${BDT_PER_USD} per US$1 (lib/currency.ts)` },
              { label: "Payouts", value: "Not live — no payment provider yet", muted: true },
            ]}
            note="When a payout backend ships, its knobs belong here as real controls."
          />
        </div>
      </div>
    </>
  );
}

function FactsCard({
  title,
  facts,
  note,
}: {
  title: string;
  facts: { label: string; value: string; href?: string; muted?: boolean }[];
  note: string;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-admin-border bg-admin-surface p-6">
      <h2 className="text-lg font-semibold leading-6 text-text">{title}</h2>
      <dl className="flex flex-col gap-3">
        {facts.map((fact) => (
          <div key={fact.label} className="flex items-baseline justify-between gap-4">
            <dt className="shrink-0 text-[13px] text-text-muted">{fact.label}</dt>
            <dd
              className={`text-right text-[13px] font-semibold ${
                fact.muted ? "text-text-muted" : "text-text"
              }`}
            >
              {fact.href ? (
                <Link href={fact.href} className="text-accent hover:text-accent-hover">
                  {fact.value}
                </Link>
              ) : (
                fact.value
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-[11px] leading-4 text-text-muted">{note}</p>
    </section>
  );
}
