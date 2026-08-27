import regionsData from "@/lib/geo/regions.json";
import { countryName, isCountryCode, type GeoOption } from "@/lib/geo";

// Server-only: about 150KB of subdivisions for all 249 countries. Kept out
// of lib/geo.ts on purpose — importing it there would put every country's
// regions into the browser bundle to let someone pick one.
const REGIONS = regionsData as Record<string, GeoOption[]>;

export function regionsFor(countryCode: string): GeoOption[] {
  return REGIONS[countryCode] ?? [];
}

export function isRegionOf(countryCode: string, regionCode: string): boolean {
  return regionsFor(countryCode).some((region) => region.code === regionCode);
}

export function regionName(countryCode: string, regionCode: string): string | null {
  return regionsFor(countryCode).find((region) => region.code === regionCode)?.name ?? null;
}

// What a profile shows: "Dhaka, Bangladesh". Built from the stored codes
// rather than from a saved string, so a corrected place name reaches every
// profile that references it instead of only new ones.
//
// A region whose code is no longer in the list (a subdivision renamed or
// merged between regenerations of the data) degrades to the country alone —
// never to a blank, and never to a stale name we cannot vouch for.
export function locationLabel(
  countryCode: string | null,
  regionCode: string | null,
): string | null {
  if (!countryCode || !isCountryCode(countryCode)) return null;
  const country = countryName(countryCode);
  const region = regionCode ? regionName(countryCode, regionCode) : null;
  return region ? `${region}, ${country}` : country;
}
