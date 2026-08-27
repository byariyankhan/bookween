export type SearchableOption = { value: string; label: string };

// Searching a list of places, with the two things that break a plain
// substring match on this particular data:
//
//   - Accents. The list holds "Åland Islands", "Côte d'Ivoire" and
//     "Curaçao"; nobody types those. Both sides are folded, so "aland" and
//     "cote" find them.
//   - Names people do not use. The list is ISO's official naming, so the
//     United States is "United States" and typing "usa" matches nothing at
//     all. The aliases below are the short list of those cases.
//
// The aliases are a search convenience and nothing else — they are never
// stored, never displayed, and adding a wrong one costs a wrong result, not
// wrong data. The stored value is always the ISO code.
const ALIASES: Record<string, readonly string[]> = {
  US: ["usa", "u s a", "america", "united states of america"],
  GB: ["uk", "u k", "britain", "great britain", "england", "scotland", "wales"],
  AE: ["uae", "u a e", "dubai", "abu dhabi"],
  KR: ["south korea"],
  KP: ["north korea"],
  NL: ["holland"],
  MM: ["burma"],
  CI: ["ivory coast"],
  CZ: ["czechia"],
  TR: ["turkiye"],
  MK: ["north macedonia"],
  SZ: ["swaziland"],
  TL: ["east timor"],
  CV: ["cabo verde"],
  VA: ["vatican"],
  SY: ["syria"],
  VE: ["venezuela"],
  BN: ["brunei"],
  FM: ["micronesia"],
  CD: ["drc", "dr congo"],
  LA: ["lao"],
  RU: ["russia"],
};

export function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

// Ranked so a typed prefix wins over a match buried in the middle: "ind"
// offers India before British Indian Ocean Territory. Below that the given
// order is kept — the country list arrives sorted by name — so the list
// never reshuffles for reasons the reader cannot see.
//
// Returns -1 for no match.
function score(option: SearchableOption, needle: string): number {
  const code = option.value.toLowerCase();
  const aliases = ALIASES[option.value];
  // Typed exactly, and therefore on purpose: the code "bd", or an alias
  // like "uk". Ranked above every name match, because otherwise "uk"
  // offers Ukraine — which starts with those letters and is not what
  // anyone typing two letters means.
  if (needle === code || aliases?.includes(needle)) return 4;

  const name = fold(option.label);
  const index = name.indexOf(needle);
  if (index === 0) return 3;
  // A match at a word boundary — "republic" in "Czech Republic".
  if (index > 0) return /[\s\-(,']/.test(name[index - 1] ?? "") ? 2 : 1;

  // A partial alias: "swazi" on the way to "swaziland".
  if (aliases?.some((alias) => alias.startsWith(needle))) return 2;

  return -1;
}

export function searchOptions(
  options: readonly SearchableOption[],
  query: string,
): SearchableOption[] {
  const needle = fold(query);
  if (!needle) return [...options];

  return options
    .map((option, index) => ({ option, index, rank: score(option, needle) }))
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .map((entry) => entry.option);
}
