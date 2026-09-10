import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DeleteAccountForm } from "@/components/settings/delete-account-form";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { auth } from "@/server/auth";

export const metadata: Metadata = {
  title: "Data & Privacy",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// 11.10 Data & Privacy (653:153), with 11.11 Deactivate or Delete Account
// (653:184) inside it rather than as its own settings row — the founder's
// call. Deleting is the last of the data controls, so it belongs beside
// what is held about you, not beside your password.
//
// What this page says about the data is the truth as the code has it: the
// policy pages explain the rules, this screen is the controls. Every row
// here goes somewhere that actually does the thing.
export default async function DataPrivacyPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  return (
    <SettingsDetail title="Data & Privacy">
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-text">What you control</h2>
          <div className="divide-y divide-border rounded-2xl border border-border bg-card">
            <ControlRow
              href="/settings/profile"
              title="Your profile"
              body="Name, photo, bio, location and interests — what other people can see."
            />
            <ControlRow
              href="/settings/notifications"
              title="What we tell you about"
              body="Turn off the notifications you don't want."
            />
            <ControlRow
              href="/settings/blocked"
              title="Blocked people"
              body="Who can't reach you, and undoing it."
            />
            <ControlRow
              href="/bookmarks"
              title="Your saved reading"
              body="Private to you — nobody sees what you've bookmarked."
            />
            {/* A device is a thing that can read your messages, which is a
                data control. The app put this row here first, for that
                reason; the site had the routes and no page at all. */}
            <ControlRow
              href="/settings/devices"
              title="Your devices"
              body="Where your messages can be read."
            />
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-text">The rules</h2>
          <div className="divide-y divide-border rounded-2xl border border-border bg-card">
            <ControlRow
              href="/data-controls"
              title="Data & Privacy policy"
              body="What is collected, what it is used for, and what is never sold."
            />
            <ControlRow
              href="/privacy"
              title="Privacy Policy"
              body="The full policy, in detail."
            />
            <ControlRow
              href="/security"
              title="Security"
              body="How accounts and uploaded documents are protected."
            />
          </div>
        </section>

        <section className="flex flex-col gap-3 border-t border-border pt-6">
          <h2 className="text-base font-semibold text-text">Leaving</h2>
          <DeleteAccountForm />
        </section>
      </div>
    </SettingsDetail>
  );
}

function ControlRow({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-text">{title}</span>
        <span className="mt-0.5 block text-xs leading-4 text-text-muted">{body}</span>
      </span>
      <span aria-hidden="true" className="shrink-0 text-lg leading-none text-text-muted">
        &rsaquo;
      </span>
    </Link>
  );
}
