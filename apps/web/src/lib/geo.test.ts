import { describe, expect, it } from "vitest";
import { COUNTRIES, countryName, isCountryCode } from "@/lib/geo";
import { isRegionOf, locationLabel, regionName, regionsFor } from "@/server/geo";

// The committed lists are data, not code, so what is worth asserting is the
// shape they have to keep: real ISO codes, no duplicates, and a region for
// every country. A regeneration that broke one of those would otherwise
// only show up as an empty dropdown in front of a real reader.
describe("country list", () => {
  it("covers every country with an alpha-2 code", () => {
    expect(COUNTRIES.length).toBeGreaterThan(200);
    for (const country of COUNTRIES) {
      expect(country.code).toMatch(/^[A-Z]{2}$/);
      expect(country.name.length).toBeGreaterThan(0);
    }
  });

  it("has no duplicate codes", () => {
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
  });

  it("is sorted by name, so the picker needs no sort of its own", () => {
    const names = COUNTRIES.map((c) => c.name);
    expect([...names].sort((a, b) => a.localeCompare(b, "en"))).toEqual(names);
  });

  it("recognises a real code and refuses anything else", () => {
    expect(isCountryCode("BD")).toBe(true);
    expect(countryName("BD")).toBe("Bangladesh");
    expect(isCountryCode("bd")).toBe(false);
    expect(isCountryCode("ZZ")).toBe(false);
    expect(countryName(null)).toBeNull();
  });
});

describe("regions", () => {
  it("gives every country at least one", () => {
    for (const country of COUNTRIES) {
      expect(regionsFor(country.code).length).toBeGreaterThan(0);
    }
  });

  it("has no duplicate codes within a country", () => {
    for (const country of COUNTRIES) {
      const codes = regionsFor(country.code).map((r) => r.code);
      expect(new Set(codes).size).toBe(codes.length);
    }
  });

  it("holds the divisions the founder's own country picker showed", () => {
    const names = regionsFor("BD").map((r) => r.name);
    expect(names).toContain("Dhaka");
    expect(names).toContain("Khulna");
    expect(regionName("BD", "C")).toBe("Dhaka");
  });

  it("will not accept a region from a different country", () => {
    expect(isRegionOf("BD", "C")).toBe(true);
    // "AL" is Alabama in the US and nothing in Bangladesh.
    expect(isRegionOf("BD", "AL")).toBe(false);
    expect(isRegionOf("US", "AL")).toBe(true);
    expect(isRegionOf("ZZ", "C")).toBe(false);
  });

  it("returns nothing for an unknown country rather than throwing", () => {
    expect(regionsFor("ZZ")).toEqual([]);
    expect(regionName("ZZ", "C")).toBeNull();
  });
});

describe("locationLabel", () => {
  it("reads as a place", () => {
    expect(locationLabel("BD", "C")).toBe("Dhaka, Bangladesh");
    expect(locationLabel("US", "NY")).toBe("New York, United States");
  });

  it("falls back to the country when the region no longer exists", () => {
    expect(locationLabel("BD", "not-a-region")).toBe("Bangladesh");
    expect(locationLabel("BD", null)).toBe("Bangladesh");
  });

  it("is null when there is no country", () => {
    expect(locationLabel(null, "C")).toBeNull();
    expect(locationLabel("ZZ", "C")).toBeNull();
  });
});
