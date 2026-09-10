"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormButton } from "@/components/ui/form-button";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { LANGUAGES } from "@/lib/languages";

// Figma 02.02, and — with `returnTo` — the Language row in Settings.
//
// ONE picker, two entrances. The Settings row used to link straight at
// `/onboarding/language`, which `proxy.ts` bounces to "/" the moment all
// three answers exist: "the steps are done, so they are no longer a place to
// be", says the gate, and it is right. That made Settings › Language a row
// that dumped a reader on the home page (founder, 2026-09-10). A second copy
// of the chips under a settings URL would have been the other way to fix it,
// and then the two lists would drift the first time a language is added.
export function LanguageForm({ returnTo }: { returnTo?: string } = {}) {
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
    // Back where they came from, when they came from Settings. Onward
    // through the gate, when this is the gate.
    router.push(returnTo ?? "/onboarding/location");
  }

  const chips = (
    <>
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
    </>
  );

  const button = (
    <FormButton type="button" disabled={isSaving || selected.size === 0} onClick={() => void save()}>
      {isSaving ? "Saving…" : returnTo ? "Save" : "Save & Continue"}
    </FormButton>
  );

  // Inside Settings the page already has its own header and back arrow, and
  // a three-step indicator would be describing a gate nobody is standing in.
  if (returnTo) {
    return (
      <div className="flex flex-col gap-6">
        <p className="text-[13px] leading-5 text-text-muted">
          The feed only shows articles in the languages you pick.
        </p>
        {chips}
        {button}
      </div>
    );
  }

  return (
    <OnboardingShell
      step="language"
      heading="Choose your language"
      subtitle="Select the languages you read and write in. You can change these later."
      backHref="/onboarding/interests"
      action={button}
    >
      {chips}
    </OnboardingShell>
  );
}
