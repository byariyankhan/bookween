// Automatic SEO metadata — the writer should not have to think about tags.
//
// On publish we scan the article and derive its keyphrases ourselves, so an
// article that ships with an empty Keywords field still carries real topic
// signals. Nothing here calls an external service: there is no keyword
// VOLUME data anywhere in the product, so these are the phrases this text is
// actually about, ranked within the article — not phrases ranked against
// global search demand. Naming that honestly matters, because the two are
// different things and only one of them is something we can know for free.
//
// Where the output goes, and why (this is the "best practice" part):
//
//   * schema.org/Article `keywords` — a real, documented property. This is
//     the placement search engines actually read for topic understanding.
//   * og `article:tag` — what social platforms and aggregators read.
//   * post.keywords in the DB — which already feeds on-site tag search and
//     the trending-tag rail (src/server/search.ts), so this improves
//     internal discovery and internal linking too, not just crawlers.
//
// Deliberately NOT `<meta name="keywords">`. Google has ignored it since
// 2009 and Bing has described stuffing it as a spam signal, so emitting it
// would be pure downside. Anyone asking "where are the meta keywords" should
// read this paragraph rather than add the tag back.

export const MAX_AUTO_KEYWORDS = 8;

// Google renders roughly 155–160 characters of a description on desktop and
// less on mobile. A longer one is not penalised, it is simply cut — so the
// useful cap is a display cap, applied at a word boundary.
export const SEO_DESCRIPTION_MAX = 160;

// How much a phrase counts for depending on where in the article it appears.
// A phrase in the title is what the piece is about; the same phrase buried in
// the twentieth paragraph is a passing mention.
const ZONE_WEIGHT = { title: 6, subtitle: 4, heading: 3, lead: 2, body: 1 } as const;
type Zone = keyof typeof ZONE_WEIGHT;

// A phrase found only in title/subtitle/headings is trusted on one sighting;
// anywhere else it has to occur at least twice to be worth indexing.
const PROMINENT_ZONE_WEIGHT = ZONE_WEIGHT.heading;

const MAX_PHRASE_WORDS = 3;

// One token: a letter or digit, then letters/digits/combining marks, with
// internal hyphens and apostrophes kept (so "e-commerce" and "writer's" stay
// whole). \p{M} is required or every Bengali vowel sign and virama would end
// the token mid-word; ZWNJ/ZWJ are kept for the same reason in conjuncts.
const TOKEN_RE =
  /[\p{L}\p{N}][\p{L}\p{N}\p{M}‌‍’']*(?:-[\p{L}\p{N}][\p{L}\p{N}\p{M}‌‍’']*)*/gu;

const BENGALI_RE = /[ঀ-৿]/u;
const LATIN_RE = /[a-z]/i;
const DIGITS_ONLY_RE = /^[\p{N}]+$/u;

const ENGLISH_STOPWORDS = new Set([
  "a","about","above","after","again","against","all","also","although","am","among","an","and",
  "another","any","anyone","are","around","as","at","back","be","became","because","become",
  "becomes","been","before","behind","being","below","best","better","between","both","but","by",
  "came","can","cannot","come","comes","could","did","do","does","doing","done","down","during",
  "each","either","else","enough","even","ever","every","few","first","for","found","from","further",
  "get","gets","getting","give","given","go","goes","going","gone","got","had","has","have","having",
  "he","her","here","hers","herself","him","himself","his","how","however","i","if","in","inside",
  "instead","into","is","it","its","itself","just","keep","kept","know","known","last","later",
  "least","less","let","like","likely","made","make","makes","making","many","may","maybe","me",
  "might","more","most","much","must","my","myself","near","need","never","new","next","no","none",
  "nor","not","nothing","now","of","off","often","on","once","one","only","onto","or","other",
  "others","otherwise","our","ours","ourselves","out","over","own","perhaps","put","quite","rather",
  "really","said","same","say","says","see","seen","several","shall","she","should","significant",
  "since","so","some","someone","something","still","such","take","taken","than","that","the",
  "their","theirs","them","themselves","then","there","therefore","these","they","thing","things",
  "this","those","though","three","through","thus","time","to","today","together","too","toward",
  "towards","two","under","until","up","upon","us","use","used","using","very","want","was","way",
  "we","well","went","were","what","when","where","whether","which","while","who","whom","whose",
  "why","will","with","within","without","would","yet","you","your","yours","yourself",
]);

// Bengali function words. Compiled from what actually recurs in Bengali prose
// rather than from a translated English list — the two languages do not put
// their grammar in the same places.
const BENGALI_STOPWORDS = new Set([
  "অথচ","অথবা","অনেক","অনেকে","অন্য","অবশ্য","আগে","আছে","আছেন","আজ","আপনার","আপনি","আবার","আমরা",
  "আমাদের","আমার","আমি","আর","আরও","আরো","ইত্যাদি","উপর","উপরে","এই","এক","একই","একটা","একটি","একে",
  "এখন","এখনও","এত","এতে","এবং","এমন","এমনকি","এর","এরা","এসে","ও","ওই","ওরা","কখনও","কম","করছে",
  "করতে","করবে","করা","করে","করেছে","করেছেন","কারণ","কি","কিছু","কিন্তু","কী","কে","কেউ","কেন",
  "কোন","কোনো","খুব","গিয়ে","চায়","চেয়ে","ছাড়া","ছিল","ছিলেন","জন্য","টা","টি","তখন","তবু","তবে",
  "তা","তাই","তাকে","তাঁর","তাদের","তার","তারা","তিনি","তুমি","তো","থাকে","থেকে","দিকে","দিয়ে",
  "দেয়","দেওয়া","দুই","দ্বারা","না","নাকি","নানা","নিজে","নিজের","নিয়ে","নেই","পর","পরে","পর্যন্ত",
  "পারে","প্রতি","প্রায়","বলা","বলে","বলেন","বা","বেশি","ভাবে","মতো","মত","মধ্যে","মাত্র","যখন",
  "যত","যদি","যা","যাওয়া","যাচ্ছে","যায়","যার","যারা","যে","যেমন","যেন","রয়েছে","লক্ষ","শুধু","সব",
  "সবাই","সময়","সঙ্গে","সাথে","সে","সেই","সেখানে","হচ্ছে","হতে","হবে","হয়","হয়েছে","হল","হলে","হলো",
  "হিসেবে","হয়ে",
]);

function isStopword(token: string): boolean {
  return ENGLISH_STOPWORDS.has(token) || BENGALI_STOPWORDS.has(token);
}

// Normalisation exists only to GROUP occurrences of the same word; whatever
// is shown to a reader or a crawler is always a surface form taken verbatim
// from the article (see surfaceFor). That split is why the English rule can
// afford to fold plurals at all, and why there is no Bengali rule: Bengali
// case endings cannot be stripped without also mangling real words
// ("নাটকে" -> "নাট"), and a wrong merge is worse than a missed one.
function normalizeToken(token: string): string {
  const lower = token.normalize("NFC").toLocaleLowerCase();
  const bare = lower.replace(/[’']s$/u, "").replace(/[’']$/u, "");

  if (!LATIN_RE.test(bare) || BENGALI_RE.test(bare)) return bare;
  if (bare.length >= 5 && bare.endsWith("ies")) return `${bare.slice(0, -3)}y`;
  if (bare.length >= 4 && bare.endsWith("s") && !/(ss|us|is|as|os)$/u.test(bare)) {
    return bare.slice(0, -1);
  }
  return bare;
}

// Tokens grouped into runs, broken wherever punctuation appears. A keyphrase
// never spans a comma or a full stop, so the break points are what stop
// "climate. Policy" from being read as the phrase "climate policy".
function tokenRuns(text: string): string[][] {
  const runs: string[][] = [];
  let run: string[] = [];
  let cursor = 0;

  for (const match of text.matchAll(TOKEN_RE)) {
    const gap = text.slice(cursor, match.index);
    if (cursor > 0 && /\S/u.test(gap)) {
      if (run.length > 0) runs.push(run);
      run = [];
    }
    run.push(match[0]);
    cursor = match.index + match[0].length;
  }

  if (run.length > 0) runs.push(run);
  return runs;
}

type Word = { surface: string; norm: string };
type Group = { words: Word[]; zone: Zone };

// Candidate groups: maximal stretches of non-stopwords. This is the RAKE
// construction — stopwords are the phrase boundaries, which is exactly what
// they are in every language that has them.
function groupsIn(text: string, zone: Zone): Group[] {
  const groups: Group[] = [];

  for (const run of tokenRuns(text)) {
    let words: Word[] = [];

    const flush = () => {
      if (words.length > 0) groups.push({ words, zone });
      words = [];
    };

    for (const token of run) {
      const norm = normalizeToken(token);
      if (norm.length === 0 || isStopword(norm)) {
        flush();
        continue;
      }
      words.push({ surface: token, norm });
    }
    flush();
  }

  return groups;
}

function isUsablePhrase(words: string[], norm: string): boolean {
  if (words.length === 0 || words.length > MAX_PHRASE_WORDS) return false;
  if (words.every((word) => DIGITS_ONLY_RE.test(word))) return false;

  if (words.length === 1) {
    const only = words[0];
    // A one-word keyword has to carry meaning on its own. Bengali packs more
    // into fewer characters than Latin script does, so the floor differs.
    const floor = BENGALI_RE.test(only) ? 2 : 3;
    return only.length >= floor;
  }

  return norm.length >= 4;
}

export type KeywordSource = {
  title: string;
  subtitle?: string | null;
  headings?: string[];
  lead?: string;
  body?: string;
  // Taxonomy labels for the article. Used only to fill unused slots at the
  // end — they describe where the article sits, which is worth publishing,
  // but they are not what the text turned out to be about.
  taxonomyLabels?: string[];
};

export function extractKeywords(
  source: KeywordSource,
  limit = MAX_AUTO_KEYWORDS,
): string[] {
  const zones: [Zone, string][] = [
    ["title", source.title ?? ""],
    ["subtitle", source.subtitle ?? ""],
    ...(source.headings ?? []).map((heading): [Zone, string] => ["heading", heading]),
    ["lead", source.lead ?? ""],
    ["body", source.body ?? ""],
  ];

  const groups = zones.flatMap(([zone, text]) =>
    text.trim().length > 0 ? groupsIn(text, zone) : [],
  );

  // RAKE word scores: degree (how long the groups a word shows up in are)
  // over frequency. A word that only ever appears alone scores 1; a word that
  // is consistently part of a longer named thing scores higher, which is what
  // separates a real keyphrase from two adjacent common words. Computed over
  // whole groups, before they are sliced into candidate phrases below.
  const degree = new Map<string, number>();
  const freq = new Map<string, number>();
  for (const group of groups) {
    const length = Math.min(group.words.length, MAX_PHRASE_WORDS);
    for (const word of group.words) {
      degree.set(word.norm, (degree.get(word.norm) ?? 0) + length);
      freq.set(word.norm, (freq.get(word.norm) ?? 0) + 1);
    }
  }
  const wordScore = (word: string) =>
    Math.min((degree.get(word) ?? 1) / (freq.get(word) ?? 1), 3);

  type Aggregate = {
    words: string[];
    count: number;
    weight: number;
    topZone: number;
    surfaces: Map<string, number>;
  };
  const aggregates = new Map<string, Aggregate>();

  // Every contiguous run of one to three words inside a group is a candidate,
  // so "climate", "climate policy" and "climate policy failure" all compete
  // on their own merits and the containment pass below keeps whichever won.
  for (const group of groups) {
    for (let start = 0; start < group.words.length; start += 1) {
      const stop = Math.min(group.words.length, start + MAX_PHRASE_WORDS);
      for (let end = start + 1; end <= stop; end += 1) {
        const slice = group.words.slice(start, end);
        const words = slice.map((word) => word.norm);
        const norm = words.join(" ");
        if (!isUsablePhrase(words, norm)) continue;

        const surface = slice.map((word) => word.surface).join(" ");
        const existing = aggregates.get(norm) ?? {
          words,
          count: 0,
          weight: 0,
          topZone: 0,
          surfaces: new Map<string, number>(),
        };
        existing.count += 1;
        existing.weight += ZONE_WEIGHT[group.zone];
        existing.topZone = Math.max(existing.topZone, ZONE_WEIGHT[group.zone]);
        existing.surfaces.set(surface, (existing.surfaces.get(surface) ?? 0) + 1);
        aggregates.set(norm, existing);
      }
    }
  }

  const ranked = [...aggregates.entries()]
    // Said once, in the middle of the body, by nobody who thought it was the
    // point: not a keyword. Prominence or repetition, one of the two.
    .filter(([, agg]) => agg.count >= 2 || agg.topZone >= PROMINENT_ZONE_WEIGHT)
    .map(([norm, agg]) => ({
      norm,
      words: agg.words,
      surface: surfaceFor(agg.surfaces),
      // Mean word score, not the sum: otherwise a four-word phrase seen once
      // in the subtitle always beats the word the article says twenty times.
      // The small length bonus keeps a real phrase ahead of its own parts.
      score:
        (agg.words.reduce((total, word) => total + wordScore(word), 0) / agg.words.length) *
        (1 + 0.3 * (agg.words.length - 1)) *
        Math.log2(1 + agg.weight),
    }))
    .sort((a, b) => b.score - a.score || a.norm.localeCompare(b.norm));

  // One slot is held back for the article's own category, so a piece always
  // carries the subject it was filed under even when the text alone fills
  // the list. The rest of the taxonomy only backfills what is left over.
  const labels = (source.taxonomyLabels ?? []).map((label) => label.trim()).filter(Boolean);
  const textLimit = Math.max(1, limit - Math.min(labels.length, 1));

  const chosen: { norm: string; words: string[]; surface: string }[] = [];
  for (const candidate of ranked) {
    if (chosen.length >= textLimit) break;
    // One idea, one keyword. Any shared word disqualifies a candidate: that
    // covers "climate change" vs "climate", and also the three overlapping
    // windows a four-word run would otherwise contribute. Whichever scored
    // higher was reached first and wins; the rest are dropped.
    const overlaps = chosen.some((kept) => kept.words.some((word) => candidate.words.includes(word)));
    if (!overlaps) chosen.push(candidate);
  }

  const keywords = chosen.map((item) => item.surface);
  const seen = new Set(keywords.map((keyword) => keyword.toLocaleLowerCase()));

  for (const label of labels) {
    if (keywords.length >= limit) break;
    const key = label.toLocaleLowerCase();
    if (seen.has(key)) continue;
    keywords.push(label);
    seen.add(key);
  }

  return keywords;
}

// The form the writer actually typed most often. Ties go to the lowercase
// one, so a word that merely started a sentence is not published capitalised.
function surfaceFor(surfaces: Map<string, number>): string {
  let best = "";
  let bestCount = -1;
  for (const [surface, count] of surfaces) {
    const better =
      count > bestCount ||
      (count === bestCount && surface.toLocaleLowerCase() === surface && best.toLocaleLowerCase() !== best);
    if (better) {
      best = surface;
      bestCount = count;
    }
  }
  return best;
}

// The description a search result shows. Prefers the writer's own subtitle
// when it is substantial enough to stand as one; a six-word subtitle makes a
// weaker snippet than the article's real opening, so in that case the
// excerpt wins. Never invents a sentence — both inputs are the writer's text.
export function metaDescriptionFrom(
  subtitle: string | null | undefined,
  excerpt: string | null | undefined,
  maxLength = SEO_DESCRIPTION_MAX,
): string | undefined {
  const cleanSubtitle = (subtitle ?? "").replace(/\s+/gu, " ").trim();
  const cleanExcerpt = (excerpt ?? "").replace(/\s+/gu, " ").trim();

  const MIN_STANDALONE_SUBTITLE = 80;
  const chosen =
    cleanSubtitle.length >= MIN_STANDALONE_SUBTITLE
      ? cleanSubtitle
      : cleanExcerpt.length > cleanSubtitle.length
        ? cleanExcerpt
        : cleanSubtitle;

  if (chosen.length === 0) return undefined;
  return truncateAtWord(chosen, maxLength);
}

function truncateAtWord(text: string, maxLength: number): string {
  // The stored excerpt already ends in an ellipsis when it was cut; do not
  // stack a second one on top of it.
  const withoutEllipsis = text.replace(/\s*…$/u, "");
  if (withoutEllipsis.length <= maxLength) {
    return withoutEllipsis === text ? text : `${withoutEllipsis}…`;
  }

  const clipped = withoutEllipsis.slice(0, maxLength - 1);
  const lastSpace = clipped.lastIndexOf(" ");
  const body = lastSpace > maxLength / 2 ? clipped.slice(0, lastSpace) : clipped;
  return `${body.replace(/[,;:।\-–—]+$/u, "").trimEnd()}…`;
}
