"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormButton } from "@/components/ui/form-button";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { MAX_PROFILE_INTERESTS } from "@/lib/reading-interests";
import { useTaxonomy } from "@/lib/use-taxonomy";

// Figma 02.01. The chips are the LIVE taxonomy (contentCategory, 0055), not
// a fixed list in this file — a category the founder renames or deactivates
// in the dashboard changes here on the next load, with no deploy.
// `returnTo` is the Settings entrance — see the note above LanguageForm for
// why the row cannot simply link at the onboarding step.
export function InterestsForm({ returnTo }: { returnTo?: string } = {}) {
  const { categories } = useTaxonomy();
  const router = useRouter();
  // Nothing pre-selected. A default here is an answer the reader never
  // gave, landing on their real profile the moment they press the button —
  // and the whole feed is built from these.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/user/profile")
      .then((response) =>
        response.ok ? (response.json() as Promise<{ interests?: string[] }>) : null,
      )
      .then((profile) => {
        if (!cancelled && profile?.interests?.length) setSelected(new Set(profile.interests));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const atLimit = selected.size >= MAX_PROFILE_INTERESTS;

  function toggle(slug: string) {
    setError("");
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(slug)) next.delete(slug);
      else if (next.size < MAX_PROFILE_INTERESTS) next.add(slug);
      return next;
    });
  }

  async function save() {
    if (selected.size === 0) {
      setError("Choose at least one interest to continue.");
      return;
    }

    setIsSaving(true);
    const response = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ interests: [...selected] }),
    });
    setIsSaving(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Could not save your interests. Try again.");
      return;
    }
    router.push(returnTo ?? "/onboarding/language");
  }

  const chips = (
    <>
      <div className="flex flex-wrap gap-2">
        {categories.map((category) => {
          const isOn = selected.has(category.slug);
          return (
            <button
              key={category.slug}
              type="button"
              aria-pressed={isOn}
              // A chip that cannot be added at the limit says so by being
              // disabled, rather than by silently doing nothing on tap.
              disabled={!isOn && atLimit}
              onClick={() => toggle(category.slug)}
              className={`rounded-pill border px-4 py-2.5 text-sm leading-4 transition-colors disabled:opacity-40 ${
                isOn
                  ? "border-accent bg-accent text-accent-contrast"
                  : "border-border bg-input text-text hover:border-text-muted"
              }`}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-text-muted">
        {selected.size} of {MAX_PROFILE_INTERESTS} chosen
      </p>
      {error ? <p className="mt-2 text-xs text-error">{error}</p> : null}
    </>
  );

  const button = (
    <FormButton type="button" disabled={isSaving || selected.size === 0} onClick={() => void save()}>
      {isSaving ? "Saving…" : returnTo ? "Save" : "Pick & Proceed"}
    </FormButton>
  );

  if (returnTo) {
    return (
      <div className="flex flex-col gap-6">
        <p className="text-[13px] leading-5 text-text-muted">
          Your interests shape the feed. Between one and {MAX_PROFILE_INTERESTS}.
        </p>
        {chips}
        {button}
      </div>
    );
  }

  return (
    <OnboardingShell
      step="interests"
      heading="What are you interested in?"
      subtitle="Choose topics you enjoy reading and writing about. You can change these later."
      action={button}
    >
      {chips}
    </OnboardingShell>
  );
}
