"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftIcon, BookIcon } from "@/components/ui/icons";

const languages = [
  { id: "bengali", label: "বাংলা (Bengali)" },
  { id: "english", label: "English" },
  { id: "hindi", label: "हिन्दी (Hindi)" },
  { id: "arabic", label: "(Arabic) العربية" },
  { id: "spanish", label: "Español (Spanish)" },
  { id: "french", label: "Français (French)" },
  { id: "german", label: "Deutsch (German)" },
  { id: "japanese", label: "日本語 (Japanese)" },
  { id: "korean", label: "한국어 (Korean)" },
  { id: "portuguese", label: "Português (Portuguese)" },
  { id: "turkish", label: "Türkçe (Turkish)" },
  { id: "italian", label: "Italiano (Italian)" },
  { id: "russian", label: "Русский (Russian)" },
  { id: "chinese", label: "中文 (Chinese)" },
  { id: "thai", label: "ไทย (Thai)" },
  { id: "indonesian", label: "Bahasa Indonesia" },
] as const;

const defaultLanguages = new Set(["bengali", "english"]);

export function LanguageForm() {
  const router = useRouter();
  const [selectedLanguages, setSelectedLanguages] = useState<Set<string>>(defaultLanguages);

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

  function saveAndContinue() {
    window.localStorage.setItem(
      "bookween-onboarding-languages",
      JSON.stringify([...selectedLanguages]),
    );
    router.push("/");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#050912] px-0 text-text sm:px-6">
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
            {languages.map((language) => {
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
            className="btn-primary mt-7 flex h-12 w-full items-center justify-center rounded-control text-sm font-semibold text-accent-contrast focus-visible:ring-2 focus-visible:ring-accent"
            onClick={saveAndContinue}
          >
            Save &amp; Continue
          </button>
        </div>
      </section>
    </main>
  );
}
