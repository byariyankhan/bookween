import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { auth } from "@/server/auth";
import { db } from "@/server/db/client";

export const metadata: Metadata = {
  title: "Account suspended",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// Where proxy.ts sends a suspended account. Shows the real reason staff
// recorded — a suspension the user can't understand is a support ticket
// waiting to happen. Reachable only while actually suspended.
export default async function SuspendedRoute() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const account = await db
    .selectFrom("user")
    .select(["status", "statusReason", "statusChangedAt"])
    .where("id", "=", session.user.id)
    .executeTakeFirst();

  if (account?.status !== "suspended") redirect("/");

  const since = account.statusChangedAt
    ? new Date(account.statusChangedAt).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <section className="w-full max-w-[420px] rounded-card border border-border bg-surface p-8 text-center">
        <h1 className="text-2xl font-bold text-text">Your account is suspended</h1>
        <p className="mt-3 text-sm leading-6 text-text-muted">
          This account can&apos;t be used while it&apos;s suspended
          {since ? ` (since ${since})` : ""}.
        </p>

        {account.statusReason && (
          <p className="mt-5 rounded-control border border-border bg-canvas px-4 py-3 text-left text-sm leading-6 text-body">
            {account.statusReason}
          </p>
        )}

        <p className="mt-5 text-sm leading-6 text-text-muted">
          If you believe this was a mistake, contact us through{" "}
          <Link href="/help" className="font-medium text-accent hover:underline">
            Help &amp; Support
          </Link>{" "}
          and we&apos;ll review it.
        </p>

        <div className="mt-6">
          <SignOutButton />
        </div>
      </section>
    </main>
  );
}
