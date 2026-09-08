// Does the subset render Bengali exactly as the original does?
//
// The structural check says every conjunct feature survived. This one draws
// with both files and compares. If a cluster silently stopped forming, the
// advance width changes and that is what this measures.
import { chromium } from "playwright-core";
import { readdirSync, readFileSync } from "node:fs";

const exe = `/opt/pw-browsers/${readdirSync("/opt/pw-browsers").find(d => d.startsWith("chromium-"))}/chrome-linux/chrome`;
const b64 = (p) => readFileSync(p).toString("base64");

// Strings chosen for what they exercise, not for length: a ya-phala with an
// explicit joiner, a reph, a stacked conjunct, Bengali digits, and a real
// sentence. If subsetting broke a lookup, one of these moves.
const SAMPLES = [
  ["ya-phala with joiner", "র‍্য"],
  ["reph", "কর্ম"],
  ["stacked conjunct", "ক্ষ্ম"],
  ["conjunct ndra", "ইন্দ্র"],
  ["bengali digits", "১২৩৪৫৬৭৮৯০"],
  ["danda sentence", "পদ্মা নদী বাংলাদেশের সবচেয়ে বড় নদী।"],
  ["mixed script", "নদী (Padma) বড় — 42"],
];

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const page = await browser.newPage();
let failures = 0;

for (const face of ["noto_sans_bengali_400", "noto_serif_bengali_400", "noto_serif_bengali_700"]) {
  const orig = b64(`/var/tmp/fonts/${face}.ttf`);
  const sub = b64(`/var/tmp/fonts/subset/${face}.ttf`);
  await page.setContent(`<html><head><style>
    @font-face { font-family: Orig; src: url(data:font/ttf;base64,${orig}) format('truetype'); }
    @font-face { font-family: Sub;  src: url(data:font/ttf;base64,${sub})  format('truetype'); }
    body { margin:0 } span { font-size: 48px; white-space: pre; }
  </style></head><body>
    ${SAMPLES.map(([, s], i) => `<div><span id="o${i}" style="font-family:Orig">${s}</span></div>
                                 <div><span id="s${i}" style="font-family:Sub">${s}</span></div>`).join("")}
  </body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const measured = await page.evaluate((n) => {
    const out = [];
    for (let i = 0; i < n; i += 1) {
      out.push([
        document.getElementById(`o${i}`).getBoundingClientRect().width,
        document.getElementById(`s${i}`).getBoundingClientRect().width,
      ]);
    }
    return out;
  }, SAMPLES.length);

  console.log(`\n${face}`);
  measured.forEach(([o, s], i) => {
    // Same shaping means the same advance to the pixel. A broken cluster
    // renders as separate letters and is measurably wider.
    const same = Math.abs(o - s) < 0.01;
    if (!same) failures += 1;
    console.log(`  ${same ? "PASS" : "FAIL"}  ${SAMPLES[i][0].padEnd(22)} original ${o.toFixed(2)}px  subset ${s.toFixed(2)}px`);
  });
}

// And the claim the whole design rests on: the Latin faces cannot draw Bengali.
await page.setContent(`<html><head><style>
  @font-face { font-family: SS; src: url(data:font/ttf;base64,${b64("/var/tmp/fonts/subset/source_serif_4_400.ttf")}) format('truetype'); }
  @font-face { font-family: NSB; src: url(data:font/ttf;base64,${b64("/var/tmp/fonts/subset/noto_serif_bengali_400.ttf")}) format('truetype'); }
  body { margin:0 } span { font-size: 48px; white-space: pre; }
</style></head><body>
  <div><span id="a" style="font-family:SS">পদ্মা নদী বাংলাদেশের</span></div>
  <div><span id="b" style="font-family:NSB">পদ্মা নদী বাংলাদেশের</span></div>
</body></html>`);
await page.evaluate(() => document.fonts.ready);
const [wSerif, wBengali] = await page.evaluate(() => [
  document.getElementById("a").getBoundingClientRect().width,
  document.getElementById("b").getBoundingClientRect().width,
]);
console.log("\nthe reason the split exists");
const differs = Math.abs(wSerif - wBengali) > 1;
if (!differs) failures += 1;
console.log(`  ${differs ? "PASS" : "FAIL"}  Source Serif 4 cannot draw Bengali — it falls to a system face`);
// Only the SIZE of the difference is asserted, not its direction. Which face
// the system substitutes decides that, and it differs per platform — a
// desktop Linux container falls to something narrower, an Android device to
// something wider. That the substitute is unpredictable is the point.
console.log(`        Source Serif 4 ${wSerif.toFixed(2)}px vs Noto Serif Bengali ${wBengali.toFixed(2)}px` +
            `  (${Math.abs(100 * (wSerif / wBengali - 1)).toFixed(1)}% apart, in whichever direction this platform's fallback lands)`);

await browser.close();
console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}\n`);
process.exit(failures === 0 ? 0 : 1);
