"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ArrowLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { maskEmail, useProfileSummary } from "./settings-summary";

// The one settings hub, both breakpoints (Figma desktop-settings frame
// 269:1762 + the earlier mobile-settings reference): below md it's the
// full-width mobile list with its own compact header; at md+ the same row
// groups render inside the frame's centered 700px surface panel. One row
// list, two presentations — the sets can't drift apart.

export function SettingsHub({
  name,
  email,
  image,
}: {
  name: string;
  email: string;
  image?: string | null;
}) {
  const router = useRouter();
  const { languageLabel, interestsLabel } = useProfileSummary();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-4 md:pb-20">
      {/* Mobile header (unchanged from the mobile settings reference). */}
      <header className="flex h-14 items-center border-b border-border bg-chrome px-5 md:hidden">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className="tap-target -ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <h1 className="ml-3 flex-1 text-[17px] font-semibold text-text">Settings</h1>
        <UserAvatar name={name} image={image} isOnline className="size-8 text-[11px]" />
      </header>

      <div className="md:mx-auto md:mt-10 md:w-full md:max-w-[700px] md:rounded-2xl md:border md:border-border md:bg-surface md:p-10">
        {/* Desktop panel header (frame: back square, 28px title, avatar). */}
        <div className="hidden items-center justify-between md:flex">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Go back"
              onClick={goBack}
              className="flex size-9 items-center justify-center rounded-control border border-border bg-chrome text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeftIcon className="size-[18px]" aria-hidden="true" />
            </button>
            <h1 className="text-[28px] font-bold text-text">Settings</h1>
          </div>
          <UserAvatar name={name} image={image} className="size-11 text-sm" />
        </div>

        <div className="md:mt-6 md:flex md:flex-col md:gap-4">
          <SettingsGroup title="Account">
            <SettingsLink href="/settings/profile" label="Edit Profile" value={name} />
            <SettingsLink href="/settings/account" label="Email Address" value={maskEmail(email)} />
            <SettingsLink href="/settings/account" label="Password" value="********" />
          </SettingsGroup>
          <SettingsGroup title="Preferences">
            <SettingsLink href="/onboarding/language" label="Language" value={languageLabel} />
            <SettingsLink href="/onboarding/interests" label="Interests" value={interestsLabel} />
            <SettingsLink href="/settings/notifications" label="Notifications" />
          </SettingsGroup>
          {/* The frame's two rows first — the ones that DO something —
              then the policy pages, which the frames omit and the founder
              asked to keep. A rule you can read is not a control you can
              use, so they are not mixed together. */}
          <SettingsGroup title="Privacy &amp; Security">
            <SettingsLink href="/settings/blocked" label="Blocked Users" />
            <SettingsLink href="/settings/data-privacy" label="Data &amp; Privacy" />
            <SettingsLink href="/terms" label="Terms of Service" />
            <SettingsLink href="/privacy" label="Privacy Policy" />
            <SettingsLink href="/data-controls" label="Your Data &amp; Controls" />
            <SettingsLink href="/security" label="Security" />
          </SettingsGroup>
          <SettingsGroup title="Policies &amp; Standards">
            <SettingsLink href="/policies/verification" label="Verification Policy" />
            <SettingsLink href="/policies/community-guidelines" label="Community Guidelines" />
            <SettingsLink href="/policies/publishing-standards" label="Content &amp; Publishing Standards" />
            <SettingsLink href="/policies/moderation" label="Moderation Policy" />
            <SettingsLink href="/policies/copyright" label="Copyright &amp; Intellectual Property" />
            <SettingsLink href="/policies/appeals" label="Appeals &amp; Enforcement" />
            <SettingsLink href="/policies/advertising" label="Advertising &amp; Sponsored Content" />
            <SettingsLink href="/policies/monetization" label="Monetization Policy" />
          </SettingsGroup>
          {/* Desktop-only, per the frame: on mobile these deliberately live
              in the profile popup instead (founder's earlier navigation
              call), so the group is hidden below md rather than reversing
              that decision. */}
          <SettingsGroup title="Support" desktopOnly>
            <SettingsLink href="/help" label="Help &amp; Support" />
            <SettingsLink href="/help/report-problem" label="Report a Problem" />
            <SettingsLink href="/about" label="About Bookween" />
          </SettingsGroup>
        </div>
      </div>
    </div>
  );
}

function SettingsGroup({
  title,
  desktopOnly,
  children,
}: {
  title: string;
  desktopOnly?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`${desktopOnly ? "hidden md:block" : "border-b border-border pt-5 last:border-b-0 md:border-b-0 md:pt-0"}`}
    >
      <h2 className="px-5 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted md:px-0 md:pb-3 md:text-xs">
        {title}
      </h2>
      <div className="md:divide-y md:divide-border">{children}</div>
    </section>
  );
}

function SettingsLink({ href, label, value }: { href: string; label: string; value?: string }) {
  return (
    <Link
      href={href}
      className="flex h-12 items-center gap-3 px-5 text-sm text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent md:h-auto md:px-0 md:py-3 md:hover:bg-transparent md:hover:opacity-80"
    >
      <span className="min-w-0 flex-1 truncate md:font-semibold">{label}</span>
      {value && (
        <span className="max-w-[145px] truncate text-[13px] text-text-muted md:max-w-[260px] md:text-sm">
          {value}
        </span>
      )}
      <ChevronRightIcon className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
    </Link>
  );
}
