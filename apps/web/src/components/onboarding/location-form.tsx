"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormButton } from "@/components/ui/form-button";
import { LocationPicker } from "@/components/location/location-picker";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";

// Figma 02.03. The last step, so finishing it is what opens the site — the
// gate in proxy.ts stops redirecting the moment all three answers exist.
export function LocationForm() {
  const router = useRouter();
  // Nothing pre-selected. This used to default to Dhaka, Bangladesh, which
  // meant every account that pressed Done without looking claimed a place
  // it had not chosen — and place is one of the three things the feed is
  // built from.
  const [value, setValue] = useState<{ countryCode: string | null; regionCode: string | null }>({
    countryCode: null,
    regionCode: null,
  });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/user/profile")
      .then((response) =>
        response.ok
          ? (response.json() as Promise<{ countryCode?: string | null; regionCode?: string | null }>)
          : null,
      )
      .then((profile) => {
        if (!cancelled && profile?.countryCode) {
          setValue({
            countryCode: profile.countryCode,
            regionCode: profile.regionCode ?? null,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const isComplete = Boolean(value.countryCode && value.regionCode);

  async function save() {
    if (!isComplete) {
      setError("Choose your country and one region to continue.");
      return;
    }

    setIsSaving(true);
    const response = await fetch("/api/user/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ countryCode: value.countryCode, regionCode: value.regionCode }),
    });
    setIsSaving(false);

    if (response.status === 401) {
      router.push("/login");
      return;
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "Could not save your location. Try again.");
      return;
    }

    router.push("/");
    // The gate reads the answers from the database on every request, so the
    // server has to be asked again — without this the home page renders
    // from a cache taken while onboarding was still unfinished.
    router.refresh();
  }

  return (
    <OnboardingShell
      step="location"
      heading="Where are you based?"
      subtitle="This helps us show you relevant articles and connect you with nearby readers."
      backHref="/onboarding/language"
      action={
        <FormButton type="button" disabled={isSaving || !isComplete} onClick={() => void save()}>
          {isSaving ? "Saving…" : "Done"}
        </FormButton>
      }
    >
      <LocationPicker
        value={value}
        onChange={(next) => {
          setError("");
          setValue(next);
        }}
        disabled={isSaving}
      />
      {error ? <p className="mt-4 text-xs text-error">{error}</p> : null}
    </OnboardingShell>
  );
}
