// The cover image's one true shape, in one place.
//
// Every surface that actually renders a cover is 16:9 and centre-crops to
// it — the feed / profile / search / bookmark card thumbnail (`CARD_THUMB`
// = `aspect-video`) and the article page's own cover (`aspect-[1.78]`). So
// 16:9 is what a writer should be handed as "the" size, and the editor's
// preview box reads its ratio from here too: what the writer sees while
// uploading is the crop the reader gets. Before this, that box was
// `h-[180px] w-full` — about 1.94:1 on a phone and 2.54:1 in the desktop
// sidebar — so nobody could see what was being cut off.
//
// 1600x900 rather than YouTube's own 1280x720 because api/upload/image caps
// stored width at 1600 (and never enlarges): at exactly 1600 wide nothing is
// downscaled at all, so it is the largest size that survives upload
// untouched. 1280 is the floor, below which a cover is visibly soft across
// a desktop article page.
export const COVER_RECOMMENDED_SIZE = "1600×900";
export const COVER_MIN_WIDTH = 1280;
export const COVER_ASPECT = 16 / 9;
// The Tailwind class for that ratio. The feed card's own CARD_THUMB is
// defined from this, so "the shape of a cover" cannot drift between the
// editor's preview and the card a reader actually sees.
export const COVER_ASPECT_CLASS = "aspect-video";
export const COVER_HINT = `16:9 · ${COVER_RECOMMENDED_SIZE} recommended`;

// How far off 16:9 before the crop is worth mentioning. 0.25 is roughly 4:3
// on one side and 21:9 on the other — inside that band a reader loses
// nothing they would notice, and warning about it would be noise.
const ASPECT_TOLERANCE = 0.25;

export type CoverImageAdvice = { text: string; tone: "info" | "warn" };

// Measured from the STORED image (the editor reads naturalWidth/Height off
// the preview it already renders). That is exact for both signals: the
// upload never enlarges, so a stored width under 1280 means the source was
// under 1280 too; and it preserves aspect ratio, so the stored ratio is the
// source's ratio. No extra request, and it works on a reopened draft as
// well as on a fresh upload.
export function coverImageAdvice(width: number, height: number): CoverImageAdvice {
  if (!width || !height) return { tone: "info", text: "" };
  const size = `${width}×${height}`;

  if (width < COVER_MIN_WIDTH) {
    return {
      tone: "warn",
      text: `${size} — under ${COVER_MIN_WIDTH}px wide, so it will look soft. ${COVER_RECOMMENDED_SIZE} is best.`,
    };
  }

  const ratio = width / height;
  if (ratio < COVER_ASPECT - ASPECT_TOLERANCE) {
    return { tone: "warn", text: `${size} — taller than 16:9, so the top and bottom are cropped.` };
  }
  if (ratio > COVER_ASPECT + ASPECT_TOLERANCE) {
    return { tone: "warn", text: `${size} — wider than 16:9, so the sides are cropped.` };
  }

  return { tone: "info", text: `${size} · 16:9` };
}
