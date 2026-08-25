"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeftIcon, BookIcon } from "@/components/ui/icons";
import { OnboardingDesktopShell } from "./onboarding-desktop-shell";
import { LANGUAGES } from "@/lib/languages";

export function LanguageForm() {
  const router = useRouter();
  // Start empty — the user picks their own languages, same reasoning as
  // the interests form (no pre-selected Bengali/English landing on a
  // profile the person never chose).
  const [selectedLanguages, setSelectedLanguages] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/user/profile")
      .then((response) => (response.ok ? (response.json() as Promise<{ languages?: string[] }>) : null))
      .then((profile) => {
        if (!cancelled && profile && profile.languages && profile.languages.length > 0) {
          setSelectedLanguages(new Set(profile.languages));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleLanguage(languageId: string) {
    setSelectedLanguages((current) => {
      const next = new Set(current);
      if (next.has(languageId)) {
        next.delete(languageId);
      } else {
        next.add(languageId);
      }
      return next;
    });
  }

  async function saveAndContinue() {
    setIsSaving(true);
    const response = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ languages: [...selectedLanguages] }),
    });
    setIsSaving(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    router.push("/");
  }

  const desktop = (
    <OnboardingDesktopShell
      step={2}
      kicker="READ IN YOUR LANGUAGE"
      headline="Ideas should never be limited by language."
      body="Bookween is built for readers and writers across cultures. Choose the languages you understand, and we'll use them to shape the articles, voices, and perspectives you discover."
      bullets={["Read in the languages you know", "Discover voices from different cultures", "Personalize your reading experience"]}
      footer="Different languages. Shared ideas."
      title="Select Your Language"
      subtitle="Choose the languages you'd like to read on Bookween."
    >
      <div className="flex max-h-[46vh] flex-col gap-3 overflow-y-auto pr-1" aria-label="Languages">
        {LANGUAGES.map((option) => {
          const isSelected = selectedLanguages.has(option.id);
          const parenIndex = option.label.indexOf(" (");
          const native = parenIndex === -1 ? option.label : option.label.slice(0, parenIndex);
          const english = parenIndex === -1 ? "" : option.label.slice(parenIndex + 2, -1);
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => toggleLanguage(option.id)}
              className={`flex w-full items-center justify-between rounded-xl border bg-[#0e1424] p-4 text-left transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                isSelected ? "border-accent" : "border-text/[0.12] hover:border-text-muted/60"
              }`}
            >
              <span className="flex items-baseline gap-3">
                <span className="text-base font-semibold text-text">{english || native}</span>
                {english && <span className="text-sm text-text/40">({native})</span>}
              </span>
              <span
                aria-hidden="true"
                className={`flex size-5 items-center justify-center rounded-[10px] ${
                  isSelected ? "bg-accent text-text" : "border-2 border-text/[0.12]"
                }`}
              >
                {isSelected && (
                  <svg viewBox="0 0 12 10" className="size-2.5" fill="none">
                    <path d="M1 5.2 4.4 8.6 11 1.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={isSaving || selectedLanguages.size === 0}
        onClick={saveAndContinue}
        className="btn-primary flex h-12 w-full items-center justify-center rounded-3xl text-[15px] font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSaving ? "Saving…" : "Save & Continue"}
      </button>
    </OnboardingDesktopShell>
  );

  return (
    <>
    {desktop}
    <main className="flex min-h-screen items-center justify-center bg-[#050912] px-0 text-text sm:px-6 md:hidden">
      <section className="relative min-h-screen w-full max-w-[375px] overflow-hidden rounded-[32px] bg-canvas px-6 py-5 sm:min-h-[812px] sm:shadow-card">
        <BookIcon
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 -right-11 h-36 w-48 text-accent/[0.05]"
          strokeWidth={1.25}
        />

        <div className="relative z-10">
          <Link
            href="/onboarding/interests"
            aria-label="Back to interests"
            className="flex size-7 items-center justify-center rounded-full text-text transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeftIcon className="size-5" />
          </Link>
          <h1 className="mt-3 text-[24px] font-bold leading-7 text-text">Choose your language</h1>
          <p className="mt-3 text-sm leading-5 text-text-muted">
            Select the languages you read and write in. You can change these later.
          </p>

          <div className="mt-7 flex flex-wrap gap-2" aria-label="Languages">
            {LANGUAGES.map((language) => {
              const isSelected = selectedLanguages.has(language.id);
              return (
                <button
                  key={language.id}
                  type="button"
                  aria-pressed={isSelected}
                  className={`h-[38px] rounded-pill border px-[15px] text-[13px] font-medium leading-4 transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                    isSelected
                      ? "border-accent bg-accent text-accent-contrast"
                      : "border-border bg-surface text-body hover:border-text-muted/60 hover:bg-surface-hover"
                  }`}
                  onClick={() => toggleLanguage(language.id)}
                >
                  {language.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isSaving || selectedLanguages.size === 0}
            className="btn-primary mt-7 flex h-12 w-full items-center justify-center rounded-control text-sm font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
            onClick={saveAndContinue}
          >
            {isSaving ? "Saving…" : "Save & Continue"}
          </button>
        </div>
      </section>
    </main>
    </>
  );
}
