"use client";

import { useEffect, useState } from "react";
import { LANGUAGES } from "@/lib/languages";

// Shared between the mobile and desktop settings hubs: the real saved
// Language/Interests values for the Preferences rows (they used to be
// hardcoded placeholder strings), plus the masked-email helper.

export function useProfileSummary() {
  const [profile, setProfile] = useState<{ interests: string[]; languages: string[] } | null>(null);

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

  return { languageLabel, interestsLabel };
}

export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const visible = local.slice(0, Math.min(3, local.length));
  return `${visible}${"*".repeat(Math.max(3, local.length - visible.length))}@${domain}`;
}
