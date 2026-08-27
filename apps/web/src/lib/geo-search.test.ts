import { describe, expect, it } from "vitest";
import { COUNTRIES } from "@/lib/geo";
import { fold, searchOptions } from "@/lib/geo-search";
import { regionsFor } from "@/server/geo";

const countryOptions = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));
const usRegions = regionsFor("US").map((r) => ({ value: r.code, label: r.name }));

const firstMatch = (query: string) => searchOptions(countryOptions, query)[0]?.label;
const codes = (query: string) => searchOptions(countryOptions, query).map((o) => o.value);

describe("fold", () => {
  it("removes the accents nobody types", () => {
    expect(fold("Åland Islands")).toBe("aland islands");
    expect(fold("Côte d'Ivoire")).toBe("cote d'ivoire");
    expect(fold("  Curaçao ")).toBe("curacao");
  });
});

describe("searching countries", () => {
  it("returns everything for an empty query", () => {
    expect(searchOptions(countryOptions, "   ")).toHaveLength(countryOptions.length);
  });

  it("puts a prefix match above one buried in the middle", () => {
    // "British Indian Ocean Territory" contains "ind" too.
    expect(firstMatch("ind")).toBe("India");
  });

  it("finds accented names typed without accents", () => {
    expect(firstMatch("aland")).toBe("Åland Islands");
    expect(firstMatch("cote d")).toBe("Côte d'Ivoire, Republic of");
    expect(firstMatch("curacao")).toBe("Curaçao");
  });

  // The list is ISO's official naming, so these are the names that would
  // otherwise return nothing at all — which is what a reader reads as "my
  // country is not here".
  it("finds countries by the name people actually type", () => {
    expect(firstMatch("usa")).toBe("United States");
    expect(firstMatch("uk")).toBe("United Kingdom");
    expect(firstMatch("uae")).toBe("United Arab Emirates");
    expect(firstMatch("south korea")).toBe("Korea, Republic of");
    expect(firstMatch("north korea")).toBe("Korea, Democratic People's Republic of");
    expect(firstMatch("holland")).toBe("Netherlands");
    expect(firstMatch("burma")).toBe("Myanmar");
    expect(firstMatch("ivory coast")).toBe("Côte d'Ivoire, Republic of");
    expect(firstMatch("swaziland")).toBe("Eswatini");
    expect(firstMatch("east timor")).toBe("Timor-Leste");
    expect(firstMatch("vatican")).toBe("Holy See (Vatican City)");
  });

  // "uk" typed in full is the United Kingdom, even though Ukraine starts
  // with those letters. One more letter and it is Ukraine again.
  it("prefers an exactly-typed alias over a country that merely starts the same", () => {
    expect(firstMatch("uk")).toBe("United Kingdom");
    expect(firstMatch("ukr")).toBe("Ukraine");
    expect(firstMatch("ukra")).toBe("Ukraine");
  });

  it("takes an exact code as the answer, not a guess", () => {
    expect(codes("bd")[0]).toBe("BD");
    expect(codes("US")[0]).toBe("US");
  });

  it("still finds the plain cases", () => {
    expect(firstMatch("bangla")).toBe("Bangladesh");
    expect(firstMatch("Bangladesh")).toBe("Bangladesh");
    expect(firstMatch("germ")).toBe("Germany");
  });

  it("returns nothing for a query that matches nothing", () => {
    expect(searchOptions(countryOptions, "qqqqzz")).toEqual([]);
  });

  it("is case-insensitive", () => {
    expect(firstMatch("BANGLADESH")).toBe("Bangladesh");
  });
});

describe("searching regions", () => {
  it("narrows a long region list", () => {
    // The founder's point: the United States has more than 40 of these.
    expect(usRegions.length).toBeGreaterThan(40);
    const matches = searchOptions(usRegions, "new");
    expect(matches.map((m) => m.label)).toContain("New York");
    expect(matches.length).toBeLessThan(usRegions.length);
  });

  it("searches only the options it was given", () => {
    // Bangladesh's divisions, so a US state must not appear.
    const bd = regionsFor("BD").map((r) => ({ value: r.code, label: r.name }));
    expect(searchOptions(bd, "alabama")).toEqual([]);
    expect(searchOptions(bd, "dhaka")[0]?.label).toBe("Dhaka");
  });
});
