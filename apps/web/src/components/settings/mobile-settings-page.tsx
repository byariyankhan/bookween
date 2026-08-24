"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { LANGUAGES } from "@/lib/languages";
import { UserAvatar } from "@/components/ui/user-avatar";

export function MobileSettingsPage({
  name,
  email,
  image,
}: {
  name: string;
  email: string;
  image?: string | null;
}) {
  const router = useRouter();
  const [profile, setProfile] = useState<{ interests: string[]; languages: string[] } | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Real saved values for the Language/Interests rows (they used to be
  // hardcoded placeholder strings).
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/user/profile")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { interests?: string[]; languages?: string[] } | null) => {
        if (!cancelled && data) {
          setProfile({ interests: data.interests ?? [], languages: data.languages ?? [] });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const languageLabel = profile
    ? profile.languages.length > 0
      ? profile.languages
          // Row-friendly short names: drop the "(English)"-style suffix
          // from the shared LANGUAGES labels.
          .map((id) => LANGUAGES.find((language) => language.id === id)?.label.replace(/\s*\(.*\)$/, "") ?? id)
          .join(", ")
      : "Not set"
    : "…";
  const interestsLabel = profile
    ? profile.interests.length > 0
      ? `${profile.interests.length} selected`
      : "Not set"
    : "…";

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  }

  return (
    <div className="mobile-page-no-nav-offset min-h-screen bg-canvas pb-4 md:hidden">
      <header className="flex h-14 items-center border-b border-border bg-chrome px-5">
        <button
          type="button"
          aria-label="Go back"
          onClick={goBack}
          className="-ml-1 flex size-8 items-center justify-center text-text focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeftIcon className="size-5" aria-hidden="true" />
        </button>
        <h1 className="ml-3 flex-1 text-[17px] font-semibold text-text">Settings</h1>
        <UserAvatar name={name} image={image} isOnline className="size-8 text-[11px]" />
      </header>

      <SettingsGroup title="Account">
        <SettingsLink href="/settings/profile" label="Edit Profile" value={name} />
        <SettingsLink href="/settings/account" label="Email Address" value={maskEmail(email)} />
        <SettingsLink href="/settings/account" label="Password" value="********" />
      </SettingsGroup>
      <SettingsGroup title="Preferences">
        <SettingsLink href="/onboarding/language" label="Language" value={languageLabel} />
        <SettingsLink href="/onboarding/interests" label="Interests" value={interestsLabel} />
      </SettingsGroup>
      <SettingsGroup title="Privacy &amp; Security">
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
    </div>
  );
}

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-border pt-5 last:border-b-0">
      <h2 className="px-5 pb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted">{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function SettingsLink({ href, label, value }: { href: string; label: string; value?: string }) {
  return (
    <Link
      href={href}
      className="flex h-12 items-center gap-3 px-5 text-sm text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
    >
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {value && <span className="max-w-[145px] truncate text-[13px] text-text-muted">{value}</span>}
      <ChevronRightIcon className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
    </Link>
  );
}

function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const visible = local.slice(0, Math.min(3, local.length));
  return `${visible}${"*".repeat(Math.max(3, local.length - visible.length))}@${domain}`;
}
