"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormButton } from "@/components/ui/form-button";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { LANGUAGES } from "@/lib/languages";

// Figma 02.02.
export function LanguageForm() {
  const router = useRouter();
  // Nothing pre-selected, same reason as interests: Bengali and English
  // used to arrive ticked, so most accounts stored two languages nobody
  // had chosen.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/user/profile")
      .then((response) =>
        response.ok ? (response.json() as Promise<{ languages?: string[] }>) : null,
      )
      .then((profile) => {
        if (!cancelled && profile?.languages?.length) setSelected(new Set(profile.languages));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  function toggle(id: string) {
    setError("");
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function save() {
    if (selected.size === 0) {
      setError("Choose at least one language to continue.");
      return;
    }

    setIsSaving(true);
    const response = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ languages: [...selected] }),
    });
    setIsSaving(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Could not save your languages. Try again.");
      return;
    }
    router.push("/onboarding/location");
  }

  return (
    <OnboardingShell
      step="language"
      heading="Choose your language"
      subtitle="Select the languages you read and write in. You can change these later."
      backHref="/onboarding/interests"
      action={
        <FormButton type="button" disabled={isSaving || selected.size === 0} onClick={() => void save()}>
          {isSaving ? "Saving…" : "Save & Continue"}
        </FormButton>
      }
    >
      <div className="flex flex-wrap gap-2">
        {LANGUAGES.map((language) => {
          const isOn = selected.has(language.id);
          return (
            <button
              key={language.id}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggle(language.id)}
              className={`rounded-pill border px-4 py-2.5 text-sm leading-4 transition-colors ${
                isOn
                  ? "border-accent bg-accent text-accent-contrast"
                  : "border-border bg-input text-text hover:border-text-muted"
              }`}
            >
              {language.label}
            </button>
          );
        })}
      </div>

      {error ? <p className="mt-4 text-xs text-error">{error}</p> : null}
    </OnboardingShell>
  );
}
