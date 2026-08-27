"use client";

import { useEffect, useState } from "react";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { COUNTRIES, type GeoOption } from "@/lib/geo";

// Country, then the regions of that country (Figma 02.03).
//
// Two dropdowns rather than a text box because the founder's reason for
// asking is content suggestion, and a typed place cannot be matched against
// another typed place: "Dhaka", "dhaka, bd" and "Dhaka Division" are the
// same city and three different strings. A list also cannot be misspelt.
//
// The country's regions are fetched, not bundled: all 4,387 of them are
// about 150KB and nobody needs more than one country's worth.
//
// Both dropdowns are searchable. A native select renders 249 countries as a
// scrolling list — the founder's own screenshot of it starts at Afghanistan
// and Aland Islands — and the United States alone has 62 regions under it.
export function LocationPicker({
  value,
  onChange,
  disabled = false,
  error,
}: {
  // A null country means nothing is chosen yet. Onboarding starts there on
  // purpose: a pre-filled country is an answer the reader never gave.
  value: { countryCode: string | null; regionCode: string | null };
  onChange: (next: { countryCode: string | null; regionCode: string | null }) => void;
  disabled?: boolean;
  error?: string;
}) {
  // Keyed by the country it belongs to, so "which regions" is derived from
  // the current country rather than kept in sync with it. Holding a list
  // and a country as two separate pieces of state is how a dropdown ends
  // up showing one country's regions under another country's name.
  const [fetched, setFetched] = useState<{ country: string; regions: GeoOption[] } | null>(null);

  const { countryCode, regionCode } = value;
  const isReady = Boolean(countryCode) && fetched?.country === countryCode;
  const regions = isReady && fetched ? fetched.regions : [];
  const isLoadingRegions = Boolean(countryCode) && !isReady;

  useEffect(() => {
    if (!countryCode) return;

    let cancelled = false;
    void fetch(`/api/geo/regions?country=${encodeURIComponent(countryCode)}`)
      .then((response) =>
        response.ok ? (response.json() as Promise<{ regions: GeoOption[] }>) : null,
      )
      .then((data) => {
        if (!cancelled) setFetched({ country: countryCode, regions: data?.regions ?? [] });
      })
      .catch(() => {
        // A failed lookup records an empty list for this country rather
        // than leaving the field loading forever. It then reads "No regions
        // available", which is honest — we cannot offer a choice we could
        // not load — and changing the country retries.
        if (!cancelled) setFetched({ country: countryCode, regions: [] });
      });

    return () => {
      cancelled = true;
    };
  }, [countryCode]);

  return (
    <div className="flex w-full flex-col gap-4">
      <SearchableSelect
        id="location-country"
        label="Country"
        placeholder="Select your country"
        searchPlaceholder="Search countries"
        options={COUNTRIES.map((country) => ({ value: country.code, label: country.name }))}
        value={countryCode ?? ""}
        disabled={disabled}
        onChange={(next) =>
          // Changing the country clears the region, always. Keeping it
          // would leave a region belonging to the previous country — which
          // the server refuses anyway, so the only thing it could achieve
          // is a save that fails for no visible reason.
          onChange({ countryCode: next || null, regionCode: null })
        }
      />

      <SearchableSelect
        id="location-region"
        label="City / State / Region"
        placeholder={
          !countryCode
            ? "Choose a country first"
            : isLoadingRegions
              ? "Loading…"
              : regions.length === 0
                ? "No regions available"
                : "Select one"
        }
        searchPlaceholder="Search regions"
        options={regions.map((region) => ({ value: region.code, label: region.name }))}
        value={regionCode ?? ""}
        disabled={disabled || !countryCode || isLoadingRegions || regions.length === 0}
        error={error}
        helper="You can choose only one from these three."
        onChange={(next) => onChange({ countryCode, regionCode: next || null })}
      />
    </div>
  );
}
