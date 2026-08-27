// Regenerates the committed country/region lists from `country-region-data`
// (a devDependency — nothing at runtime depends on it).
//
//   node scripts/generate-geo-data.mjs
//
// Committed rather than read from node_modules at runtime for two reasons:
// a reader's stored location must not change meaning because a package
// published a new version, and the production bundle should not carry a
// third-party dependency for a list that changes once a decade.
//
// Codes are ISO 3166: alpha-2 for the country, the ISO 3166-2 subdivision
// suffix for the region (so Dhaka is BD + C, written BD-C in full). Names
// can be corrected later; the codes are what is stored.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const source = JSON.parse(
  readFileSync(join(here, "../../../node_modules/country-region-data/data.json"), "utf8"),
);

const countries = [];
const regions = {};

for (const entry of source) {
  const code = entry.countryShortCode;
  if (!/^[A-Z]{2}$/.test(code)) throw new Error(`Not an alpha-2 country code: ${code}`);
  if (entry.regions.length === 0) throw new Error(`${code} has no regions`);

  countries.push({ code, name: entry.countryName });
  regions[code] = entry.regions.map((region) => {
    // A handful of subdivisions carry no ISO suffix in the source. Their
    // name is the only identifier they have, so it becomes the code —
    // stable enough, because it is what the source itself keys them by.
    const short = region.shortCode?.trim() || region.name;
    return { code: short, name: region.name };
  });

  const seen = new Set();
  for (const region of regions[code]) {
    if (seen.has(region.code)) throw new Error(`${code} has two regions coded ${region.code}`);
    seen.add(region.code);
  }
}

countries.sort((a, b) => a.name.localeCompare(b.name, "en"));

writeFileSync(join(here, "../src/lib/geo/countries.json"), `${JSON.stringify(countries, null, 1)}\n`);
writeFileSync(join(here, "../src/lib/geo/regions.json"), `${JSON.stringify(regions)}\n`);

const regionCount = Object.values(regions).reduce((total, list) => total + list.length, 0);
console.log(`countries: ${countries.length}  regions: ${regionCount}`);
